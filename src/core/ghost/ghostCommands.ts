import fs from 'node:fs';
import path from 'node:path';

import { SessionStore } from '../session/session';
import { ReportStore } from '../report/report';
import { Database } from '../storage/database';
import { GhostDoctor } from '../doctor/ghostDoctor';
import { OllamaInstaller } from '../configuration/ollamaInstaller';
import { OllamaProbe } from '../configuration/ollamaProbe';
import { DOWNLOADBLE_LIST} from '../configuration/config';
import type { AppPaths } from '../configuration/paths';
import type { ModelRouter } from '../bot/router';
import type { Session, SessionMessage } from '../session/session';
import { ShellRunner } from '../base/shellRunner';
import { CommandOutput } from './commandOutput';
import type { GhostTerminal } from './commandOutput';
interface Command{
    usage: string,
    run: (args: string[], out: CommandOutput) => string[],
}

type DownloadStatus = (label: string | null) => void;

export class GhostCommands extends ShellRunner{
    static readonly PATTERN = /\x1b\]7771;([^\x07]*)\x07/g;
    private static readonly DANCE = ['\\(^o^)/', '_(^o^)_', '/(^o^)\\', '_(^o^)_'];
    private static readonly DANCE_FRAME_MS = 300;

    readonly binDir: string;
    readonly reportStore: ReportStore;
    private installer = new OllamaInstaller();
    driver = false;

    private sessions: SessionStore;
    private session: Session;
    private commandLog: string;
    private doctor = new GhostDoctor();
    private probe = new OllamaProbe();
    private downloadListener: DownloadStatus = () => {};

    private commands: Record<string, Command> = {
        '--history': { usage: '--history', run: () => this.history() },
        '--continue': { usage: '--continue SESSION_ID', run: ([id]) => this.continueSession(id) },
        '--newSession': { usage: '--newSession', run: () => this.newSession() },
        '--driver': { usage: '--driver [yes | no]', run: ([value]) => this.setDriver(value) },
        '--report': { usage: '--report', run: () => this.showReports() },
        '--doctor': { usage: '--doctor', run: (_, out) => this.inBackground(out, this.checkRequirements(out)) },
        '--models': { usage: '--models', run: (_, out) => this.inBackground(out, this.listModels(out)) },
        '--model-switch': { usage: '--model-switch MODEL_NAME', run: ([name], out) => this.inBackground(out, this.switchModel(out, name)) },
        '--install-requirements': { usage: '--install-requirements', run: (_, out) => this.inBackground(out, this.installRequirements(out)) },
        '--listDownloadableModels': { usage: '--listDownloadableModels', run: (_, out) => this.inBackground(out, this.showDownloadableModels(out)) },
        '--getDownloadableModel': { usage: '--getDownloadableModel MODEL_NAME', run: ([name], out) => this.getDownloadableModel(out, name) },
    };

    constructor(paths: AppPaths, private router: ModelRouter){
        super();
        const db = new Database(paths.dataRoot);
        this.sessions = new SessionStore(paths.sessionRoot, db);
        this.reportStore = new ReportStore(paths.dataRoot, db);
        this.session = this.sessions.create();
        this.commandLog = path.join(paths.dataRoot, 'commands.jsonl');
        this.binDir = path.join(paths.appRoot, 'bin');
        this.installScript();
    }

    get current(): Session{
        return this.session;
    }

    onDownload(listener: DownloadStatus): void{
        this.downloadListener = listener;
    }

    record(from: SessionMessage['from'], text: string, session: Session = this.session): void{
        this.sessions.append(session, from, text);
    }

    run(input: string, terminal: GhostTerminal): string{
        const [flag = '', ...args] = input.trim().split(/\s+/);
        this.logCommand(input.trim());

        const command = this.commands[flag];
        const lines = command ? command.run(args, new CommandOutput(terminal)) : this.usage();
        return lines.map((line) => line + '\r\n').join('');
    }

    private history(): string[]{
        const sessions = this.sessions.list();
        if (sessions.length === 0){
            return ['No sessions yet.'];
        }
        return sessions.map((session) => {
            const firstQuestion = session.messages.find((message) => message.from === 'user')?.text ?? '';
            const current = session.id === this.session.id ? ' (current)' : '';
            return `${session.id}  ${GhostCommands.formatTime(session.updatedAt)}  ${session.messages.length} msgs  ${firstQuestion.slice(0, 50)}${current}`;
        });
    }

    private continueSession(id: string | undefined): string[]{
        if (!id){
            return this.usage();
        }
        const found = this.sessions.load(id);
        if (!found){
            return [`No session with id ${id}`];
        }
        this.session = found;
        return [`Continuing session ${found.id}`];
    }

    private newSession(): string[]{
        this.session = this.sessions.create();
        return [`New session ${this.session.id}`];
    }

    private setDriver(value: string | undefined): string[]{
        if (value === 'yes'){
            this.driver = true;
        } else if (value === 'no'){
            this.driver = false;
        } else if (value === undefined){
            this.driver = !this.driver;
        } else {
            return [`usage: ghost ${this.commands['--driver'].usage}`];
        }
        return [this.driver ? 'Driver mode on: Ghost can run commands in this terminal after you approve them' : 'Driver mode off'];
    }

    // Only models that are actually installed in ollama can be used.
    private async listModels(out: CommandOutput): Promise<void>{
        for (const name of this.router.list()){
            if (!(await this.probe.hasModel(name))){
                continue;
            }
            out.print(name === this.router.current.name ? `${name} (current)` : name);
        }
    }

    private async switchModel(out: CommandOutput, name: string | undefined): Promise<void>{
        if (!name){
            out.print(`usage: ghost ${this.commands['--model-switch'].usage}`);
            return;
        }
        if (!(await this.probe.hasModel(name))){
            out.print(`${name} is not installed. Download it with: ghost --getDownloadableModel ${name}`);
            return;
        }
        out.print(this.router.switch(name) ? `Switched to ${name}` : `No model named ${name}`);
    }

    private showReports(): string[]{
        const reports = this.reportStore.list(this.session.id);
        if (reports.length === 0){
            return ['No reports yet for this session.'];
        }
        return reports.flatMap((report) => [
            `[${GhostCommands.formatTime(report.at)}] ${report.commandCount} commands`,
            report.summary,
            '',
        ]);
    }

    private async checkRequirements(out: CommandOutput): Promise<void>{
        for (const line of await this.doctor.check()){
            out.print(line);
        }
    }

    private installRequirements(out: CommandOutput): Promise<void>{
        return this.installer.install((line) => out.print(line));
    }

    // For slow commands: nothing is printed now, results arrive later through out.print().
    private inBackground(out: CommandOutput, task: Promise<void>): string[]{
        task.catch((error) => out.print(`ghost: ${(error as Error).message}`))
            .finally(() => out.promptReady());
        return [];
    }

    private usage(): string[]{
        return [`usage: ${Object.values(this.commands).map((command) => `ghost ${command.usage}`).join(' | ')}`];
    }

    private logCommand(command: string): void{
        const entry = { at: new Date().toISOString(), session: this.session.id, command };
        fs.appendFileSync(this.commandLog, JSON.stringify(entry) + '\n');
    }

    private installScript(): void{
        fs.mkdirSync(this.binDir, { recursive: true });
        const script = path.join(this.binDir, 'ghost');
        fs.writeFileSync(script, `#!/bin/sh\nprintf '\\033]7771;%s\\007' "$*"\n`);
        fs.chmodSync(script, 0o755);
    }
    
    private listDownloadableModels(): string[]{
        return DOWNLOADBLE_LIST;
    }

    private async showDownloadableModels(out: CommandOutput): Promise<void>{
        for (const name of this.listDownloadableModels()){
            out.print(await this.probe.hasModel(name) ? `${name} (downloaded)` : name);
        }
    }

    private getDownloadableModel(out: CommandOutput, modelName: string): string[] {
        const modelNames = this.listDownloadableModels();
        if (!modelName){
            return ["Provide a model name. Retry and pass one of these available models", ...modelNames];
        }

        if (!modelNames.includes(modelName)){
            return [`${modelName} is not found`];
        }

        return this.inBackground(out, this.downloadModel(out, modelName));
    }

    private async downloadModel(out: CommandOutput, modelName: string): Promise<void>{
        this.downloadListener(`Downloading ${modelName}`);
        let frame = 0;
        const dance = setInterval(() => {
            const dancer = GhostCommands.DANCE[frame++ % GhostCommands.DANCE.length];
            out.replaceLine(`${dancer} downloading ${modelName}`);
        }, GhostCommands.DANCE_FRAME_MS);

        let installed = false;
        try {
            installed = await this.installer.pullChosenModel((line) => out.print(CommandOutput.CLEAR_LINE + line), modelName);
        } finally {
            clearInterval(dance);
            out.replaceLine('');
            this.downloadListener(null);
        }
        if (installed){
            await this.switchModel(out, modelName);
        }
    }

    
    private static formatTime(iso: string): string{
        return iso.slice(0, 16).replace('T', ' ');
    }


}

