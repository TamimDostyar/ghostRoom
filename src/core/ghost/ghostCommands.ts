import fs from 'node:fs';
import path from 'node:path';

import { SessionStore } from '../session/session';
import { ReportStore } from '../report/report';
import { Database } from '../storage/database';
import { GhostDoctor } from '../doctor/ghostDoctor';
import { SystemSetupInstallation } from '../configuration/installation';
import type { ModelRouter } from '../bot/router';
import type { Session, SessionMessage } from '../session/session';
import type { GhostPaths } from '../../../app';

interface Command{
    usage: string,
    run: (args: string[]) => string[],
}

type Print = (text: string) => void;

export class GhostCommands{
    static readonly PATTERN = /\x1b\]7771;([^\x07]*)\x07/g;

    readonly binDir: string;
    readonly reportStore: ReportStore;
    driver = false;

    private sessions: SessionStore;
    private session: Session;
    private commandLog: string;
    readonly installer: SystemSetupInstallation;
    private doctor: GhostDoctor;
    private printListener: Print = () => {};

    private commands: Record<string, Command> = {
        '--history': { usage: '--history', run: () => this.history() },
        '--continue': { usage: '--continue SESSION_ID', run: ([id]) => this.continueSession(id) },
        '--newSession': { usage: '--newSession', run: () => this.newSession() },
        '--driver': { usage: '--driver [yes | no]', run: ([value]) => this.setDriver(value) },
        '--report': { usage: '--report', run: () => this.showReports() },
        '--doctor': { usage: '--doctor', run: () => this.inBackground(this.checkRequirements()) },
        '--models': { usage: '--models', run: () => this.listModels() },
        '--model-switch': { usage: '--model-switch MODEL_NAME', run: ([name]) => this.switchModel(name) },
        '--install-requirements': { usage: '--install-requirements', run: () => this.inBackground(this.installRequirements()) },
    };

    constructor(paths: GhostPaths, private router: ModelRouter){
        const db = new Database(paths.dataRoot);
        this.sessions = new SessionStore(paths.sessionRoot, db);
        this.reportStore = new ReportStore(paths.dataRoot, db);
        this.session = this.sessions.create();
        this.commandLog = path.join(paths.dataRoot, 'commands.jsonl');
        this.binDir = path.join(paths.appRoot, 'bin');
        this.installer = new SystemSetupInstallation(paths.modelsRoot);
        this.doctor = new GhostDoctor(paths.modelsRoot);
        this.installScript();
    }

    get current(): Session{
        return this.session;
    }

    onPrint(listener: Print): void{
        this.printListener = listener;
    }

    record(from: SessionMessage['from'], text: string, session: Session = this.session): void{
        this.sessions.append(session, from, text);
    }

    run(input: string): string{
        const [flag = '', ...args] = input.trim().split(/\s+/);
        this.logCommand(input.trim());

        const command = this.commands[flag];
        const lines = command ? command.run(args) : this.usage();
        return lines.map((line) => line + '\r\n').join('');
    }

    private history(): string[]{
        const all = this.sessions.list();
        if (all.length === 0){
            return ['No sessions yet.'];
        }
        return all.map((s) => {
            const first = s.messages.find((m) => m.from === 'user')?.text ?? '';
            const current = s.id === this.session.id ? ' (current)' : '';
            return `${s.id}  ${GhostCommands.formatTime(s.updatedAt)}  ${s.messages.length} msgs  ${first.slice(0, 50)}${current}`;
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

    private listModels(): string[]{
        return this.router.list().map((name) => name === this.router.current.name ? `${name} (current)` : name);
    }

    private switchModel(name: string | undefined): string[]{
        if (!name){
            return [`usage: ghost ${this.commands['--model-switch'].usage}`];
        }
        return [this.router.switch(name) ? `Switched to ${name}` : `No model named ${name}. Try ghost --models`];
    }

    private showReports(): string[]{
        const all = this.reportStore.list(this.session.id);
        if (all.length === 0){
            return ['No reports yet for this session.'];
        }
        return all.flatMap((report) => [
            `[${GhostCommands.formatTime(report.at)}] ${report.commandCount} commands`,
            report.summary,
            '',
        ]);
    }

    private async checkRequirements(): Promise<void>{
        for (const line of await this.doctor.check()){
            this.print(line);
        }
    }

    private installRequirements(): Promise<void>{
        return this.installer.installAll((line) => this.print(line));
    }

    private inBackground(task: Promise<void>): string[]{
        task.catch((error) => this.print(`ghost: ${(error as Error).message}`));
        return [];
    }

    private print(text: string): void{
        this.printListener(text.replace(/\r?\n/g, '\r\n') + '\r\n');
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

    private static formatTime(iso: string): string{
        return iso.slice(0, 16).replace('T', ' ');
    }
}
