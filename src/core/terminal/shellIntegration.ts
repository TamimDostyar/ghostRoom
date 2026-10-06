import fs from 'node:fs';
import path from 'node:path';

interface FinishedCommand{
    command: string,
    exitCode: number,
    output: string,
}

export class ShellStream{
    private static readonly PATTERN = /\x1b\]7772;([^\x07]*)\x07/g;
    private static readonly MAX_OUTPUT = 4000;

    private capturing = false;
    private output = '';

    process(data: string, onFinished: (command: FinishedCommand) => void): string{
        let last = 0;
        for (const match of data.matchAll(ShellStream.PATTERN)){
            this.capture(data.slice(last, match.index));
            last = match.index + match[0].length;

            const [kind, code, ...command] = match[1].split(';');
            if (kind === 'B'){
                this.capturing = true;
                this.output = '';
            } else if (kind === 'E'){
                onFinished({ command: command.join(';'), exitCode: Number(code), output: ShellStream.clean(this.output) });
                this.capturing = false;
                this.output = '';
            }
        }
        this.capture(data.slice(last));
        return data.replace(ShellStream.PATTERN, '');
    }

    private capture(text: string): void{
        if (this.capturing){
            this.output = (this.output + text).slice(-ShellStream.MAX_OUTPUT);
        }
    }

    private static clean(text: string): string{
        return text
            .replace(/\x1b\[[0-9;?]*[ -\/]*[@-~]/g, '')
            .replace(/\x1b\][^\x07]*\x07/g, '')
            .replace(/\r/g, '')
            .replace(/\n?%\s*$/, '')
            .trim();
    }
}

// The "ghost" script on PATH prints its arguments inside OSC 7771, which the app catches and runs.
export class ShellIntegration{
    static readonly GHOST_COMMAND = /\x1b\]7771;([^\x07]*)\x07/g;

    private zdotdir: string;
    private binDir: string;

    constructor(root: string){
        this.zdotdir = path.join(root, 'zsh');
        this.binDir = path.join(root, 'bin');
        this.installHooks();
        this.installGhostScript();
    }

    stream(): ShellStream{
        return new ShellStream();
    }

    args(shell: string): string[]{
        return ['zsh', 'bash'].includes(path.basename(shell)) ? ['-l'] : [];
    }

    env(shell: string): Record<string, string>{
        return {
            ...(process.env as Record<string, string>),
            ...this.zshEnv(shell),
            GHOST_BIN: this.binDir,
            PATH: `${this.binDir}:${process.env.PATH}`,
        };
    }

    private zshEnv(shell: string): Record<string, string>{
        if (path.basename(shell) !== 'zsh'){
            return {};
        }
        return { ZDOTDIR: this.zdotdir, GHOST_USER_ZDOTDIR: process.env.ZDOTDIR ?? process.env.HOME ?? '' };
    }

    private installGhostScript(): void{
        fs.mkdirSync(this.binDir, { recursive: true });
        const script = path.join(this.binDir, 'ghost');
        fs.writeFileSync(script, `#!/bin/sh\nprintf '\\033]7771;%s\\007' "$*"\n`);
        fs.chmodSync(script, 0o755);
    }

    // .zshrc switches ZDOTDIR back for good, so zsh then reads the user's .zlogin by itself.
    private installHooks(): void{
        fs.mkdirSync(this.zdotdir, { recursive: true });
        this.writeHook('.zshenv', ShellIntegration.sourceUserFile('.zshenv'));
        this.writeHook('.zprofile', ShellIntegration.sourceUserFile('.zprofile'));
        this.writeHook('.zshrc', [
            'ZDOTDIR=${GHOST_USER_ZDOTDIR:-$HOME}',
            '[ -f "$ZDOTDIR/.zshrc" ] && source "$ZDOTDIR/.zshrc"',
            '[ -n "$GHOST_BIN" ] && path=("$GHOST_BIN" $path)',
            '__ghost_preexec() { __ghost_cmd=$1; printf \'\\033]7772;B\\007\' }',
            '__ghost_precmd() {',
            '  local code=$?',
            '  [ -n "$__ghost_cmd" ] && printf \'\\033]7772;E;%s;%s\\007\' "$code" "$__ghost_cmd"',
            '  __ghost_cmd=',
            '}',
            'preexec_functions+=(__ghost_preexec)',
            'precmd_functions=(__ghost_precmd $precmd_functions)',
        ]);
    }

    private writeHook(name: string, lines: string[]): void{
        fs.writeFileSync(path.join(this.zdotdir, name), [...lines, ''].join('\n'));
    }

    private static sourceUserFile(name: string): string[]{
        return [
            '__ghost_zdotdir=$ZDOTDIR',
            'ZDOTDIR=${GHOST_USER_ZDOTDIR:-$HOME}',
            `[ -f "$ZDOTDIR/${name}" ] && source "$ZDOTDIR/${name}"`,
            'ZDOTDIR=$__ghost_zdotdir',
        ];
    }
}

export type { FinishedCommand };
