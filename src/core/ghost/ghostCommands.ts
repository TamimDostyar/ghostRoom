import fs from 'node:fs';
import path from 'node:path';

import { CommandOutput } from './commandOutput';
import { BackgroundCommand, QuickCommand } from './ghostCommand';
import type { GhostCommand } from './ghostCommand';
import type { GhostTerminal } from './commandOutput';
import type { ModelCommands } from './modelCommands';
import type { AppPaths } from '../configuration/paths';
import type { Conversation } from '../session/conversation';
import type { ReportStore } from '../report/report';
import type {EditConfiguration} from './editConfig'

export class GhostCommands{
    private commandLog: string;

    private commands: Record<string, GhostCommand> = {
        '--history': new QuickCommand('--history', () => this.history()),
        '--continue': new QuickCommand('--continue SESSION_ID', ([id]) => this.continueSession(id)),
        '--newSession': new QuickCommand('--newSession', () => this.newSession()),
        '--driver': new QuickCommand('--driver [yes | no]', ([value]) => this.setDriver(value)),
        '--report': new QuickCommand('--report', () => this.showReports()),
        '--doctor': new BackgroundCommand('--doctor', (_, out) => this.models.checkRequirements(out)),
        '--install-requirements': new BackgroundCommand('--install-requirements', (_, out) => this.models.installRequirements(out)),
        '--models': new BackgroundCommand('--models', (_, out) => this.models.listInstalled(out)),
        '--model-switch': new BackgroundCommand('--model-switch MODEL_NAME', ([name], out) => this.models.switchTo(out, name)),
        '--ls-models': new BackgroundCommand('--ls-models', (_, out) => this.models.listDownloadable(out)),
        '--ls-d-models': new BackgroundCommand('--ls-d-models MODEL_NAME', ([name], out) => this.models.download(out, name)),
        '--edit-config': new BackgroundCommand('--edit-config', () => this.config.compile()),

    };

    constructor(
        paths: AppPaths,
        private conversation: Conversation,
        private reports: ReportStore,
        private models: ModelCommands,
        private config: EditConfiguration
    ){
        this.commandLog = path.join(paths.dataRoot, 'commands.jsonl');
    }

    // Returns the text to show in place of the "ghost ..." line.
    run(input: string, terminal: GhostTerminal): string{
        const [flag = '', ...args] = input.trim().split(/\s+/);
        this.logCommand(input.trim());

        const command = this.commands[flag];
        const lines = command ? command.run(args, new CommandOutput(terminal)) : this.usage();
        return lines.map((line) => line + '\r\n').join('');
    }

    private history(): string[]{
        const sessions = this.conversation.history();
        if (sessions.length === 0){
            return ['No sessions yet.'];
        }
        return sessions.map((session) => {
            const firstQuestion = session.messages.find((message) => message.from === 'user')?.text ?? '';
            const current = session.id === this.conversation.current.id ? ' (current)' : '';
            return `${session.id}  ${GhostCommands.formatTime(session.updatedAt)}  ${session.messages.length} msgs  ${firstQuestion.slice(0, 50)}${current}`;
        });
    }

    private continueSession(id: string | undefined): string[]{
        if (!id){
            return this.usage();
        }
        const found = this.conversation.resume(id);
        return [found ? `Continuing session ${found.id}` : `No session with id ${id}`];
    }

    private newSession(): string[]{
        return [`New session ${this.conversation.startNew().id}`];
    }

    private setDriver(value: string | undefined): string[]{
        if (value === 'yes'){
            this.conversation.setDriver(true);
        } else if (value === 'no'){
            this.conversation.setDriver(false);
        } else if (value === undefined){
            this.conversation.setDriver(!this.conversation.driver);
        } else {
            return ['usage: ghost --driver [yes | no]'];
        }
        return [this.conversation.driver ? 'Driver mode on: Ghost can run commands in this terminal after you approve them' : 'Driver mode off'];
    }

    private showReports(): string[]{
        const reports = this.reports.list(this.conversation.current.id);
        if (reports.length === 0){
            return ['No reports yet for this session.'];
        }
        return reports.flatMap((report) => [
            `[${GhostCommands.formatTime(report.at)}] ${report.commandCount} commands`,
            report.summary,
            '',
        ]);
    }

    private usage(): string[]{
        return [`usage: ${Object.values(this.commands).map((command) => `ghost ${command.usage}`).join(' | ')}`];
    }

    private logCommand(command: string): void{
        const entry = { at: new Date().toISOString(), session: this.conversation.current.id, command };
        fs.appendFileSync(this.commandLog, JSON.stringify(entry) + '\n');
    }

    private static formatTime(iso: string): string{
        return iso.slice(0, 16).replace('T', ' ');
    }
}
