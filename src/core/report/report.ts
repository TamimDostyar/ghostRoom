import fs from 'node:fs';
import path from 'node:path';

import type { FinishedCommand } from '../terminal/shellIntegration';
import type { Database } from '../storage/database';

interface Report{
    at: string,
    commandCount: number,
    summary: string,
}

export class ReportStore{
    private dir: string;
    private buffers = new Map<string, FinishedCommand[]>();

    constructor(root: string, private db?: Database){
        this.dir = path.join(root, 'reports');
        fs.mkdirSync(this.dir, { recursive: true });
    }

    record(sessionId: string, command: FinishedCommand): void{
        const buffer = this.buffers.get(sessionId) ?? [];
        buffer.push(command);
        this.buffers.set(sessionId, buffer);
        this.db?.addCommand(sessionId, command.command, command.exitCode, command.output, new Date().toISOString());
    }

    list(sessionId: string): Report[]{
        return this.db ? this.db.reports(sessionId) : this.fileReports(sessionId);
    }

    // The last few commands *with their real output*, so Ghost can answer
    // questions about files and results from actual data instead of guessing.
    recentCommands(sessionId: string, limit = 12): FinishedCommand[]{
        if (this.db){
            return this.db.recentCommands(sessionId, limit) as FinishedCommand[];
        }
        return (this.buffers.get(sessionId) ?? []).slice(-limit);
    }

    pendingSessions(): string[]{
        return [...this.buffers].filter(([, buffer]) => buffer.length > 0).map(([id]) => id);
    }

    async flush(sessionId: string, summarize: (activity: string) => Promise<string>): Promise<Report | null>{
        const buffer = this.buffers.get(sessionId);
        if (!buffer || buffer.length === 0){
            return null;
        }
        this.buffers.set(sessionId, []);

        const activity = buffer
            .map((c) => `$ ${c.command}  (exit ${c.exitCode})\n${c.output || '(no output)'}`)
            .join('\n\n');
        const report: Report = { at: new Date().toISOString(), commandCount: buffer.length, summary: await summarize(activity) };

        this.db?.addReport(sessionId, report.at, report.commandCount, report.summary);
        fs.writeFileSync(this.fileFor(sessionId)!, JSON.stringify([...this.fileReports(sessionId), report], null, 2));
        return report;
    }

    private fileReports(sessionId: string): Report[]{
        const file = this.fileFor(sessionId);
        if (!file || !fs.existsSync(file)){
            return [];
        }
        return JSON.parse(fs.readFileSync(file, 'utf8'));
    }

    private fileFor(sessionId: string): string | null{
        if (!/^[\w-]+$/.test(sessionId)){
            return null;
        }
        return path.join(this.dir, `${sessionId}.json`);
    }
}

export type { Report };
