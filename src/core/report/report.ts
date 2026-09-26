import path from 'node:path';

import { JsonFileStore } from '../storage/jsonFileStore';
import type { FinishedCommand } from '../terminal/shellIntegration';
import type { Database } from '../storage/database';

interface Report{
    at: string,
    commandCount: number,
    summary: string,
}

type Summarize = (activity: string) => Promise<string>;

// Collects finished terminal commands per session and periodically turns them into a written report.
export class ReportStore extends JsonFileStore<Report[]>{
    private static readonly RECENT_COMMANDS = 12;

    // Commands recorded since the last report, per session id.
    private pending = new Map<string, FinishedCommand[]>();

    constructor(root: string, private db: Database){
        super(path.join(root, 'reports'));
    }

    record(sessionId: string, command: FinishedCommand): void{
        const commands = this.pending.get(sessionId) ?? [];
        commands.push(command);
        this.pending.set(sessionId, commands);
        this.db.addCommand(sessionId, command, new Date().toISOString());
    }

    list(sessionId: string): Report[]{
        return this.db.reports(sessionId);
    }

    recentCommands(sessionId: string): FinishedCommand[]{
        return this.db.recentCommands(sessionId, ReportStore.RECENT_COMMANDS);
    }

    pendingSessions(): string[]{
        return [...this.pending]
            .filter(([, commands]) => commands.length > 0)
            .map(([sessionId]) => sessionId);
    }

    async flush(sessionId: string, summarize: Summarize): Promise<void>{
        const commands = this.pending.get(sessionId);
        if (!commands || commands.length === 0){
            return;
        }
        this.pending.set(sessionId, []);

        const activity = commands
            .map((command) => `$ ${command.command}  (exit ${command.exitCode})\n${command.output || '(no output)'}`)
            .join('\n\n');
        const report: Report = { at: new Date().toISOString(), commandCount: commands.length, summary: await summarize(activity) };

        this.db.addReport(sessionId, report);
        this.write(sessionId, [...(this.read(sessionId) ?? []), report]);
    }
}

export type { Report };
