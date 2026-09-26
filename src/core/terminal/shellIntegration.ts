import fs from 'node:fs';
import path from 'node:path';

interface FinishedCommand{
    command: string,
    exitCode: number,
    output: string,
}

// Reads one terminal's output and reports each command when it finishes.
// The zsh hooks below mark a command's start with OSC 7772;B and its end with OSC 7772;E;<exit code>;<command>.
export class ShellStream{
    private static readonly PATTERN = /\x1b\]7772;([^\x07]*)\x07/g;
    private static readonly MAX_OUTPUT = 4000;

    private capturing = false;
    private output = '';

    // Returns the data with the markers removed, ready to display.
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

// Installs zsh hooks (in a private ZDOTDIR that still loads the user's own config) so commands can be tracked.
export class ShellIntegration{
    private zdotdir: string;

    constructor(root: string){
        this.zdotdir = path.join(root, 'zsh');
        this.installHooks();
    }

    stream(): ShellStream{
        return new ShellStream();
    }

    env(shell: string): Record<string, string>{
        if (path.basename(shell) !== 'zsh'){
            return {};
        }
        return { ZDOTDIR: this.zdotdir, GHOST_USER_ZDOTDIR: process.env.ZDOTDIR ?? process.env.HOME ?? '' };
    }

    private installHooks(): void{
        fs.mkdirSync(this.zdotdir, { recursive: true });
        fs.writeFileSync(path.join(this.zdotdir, '.zshenv'), [
            '__ghost_zdotdir=$ZDOTDIR',
            'ZDOTDIR=${GHOST_USER_ZDOTDIR:-$HOME}',
            '[ -f "$ZDOTDIR/.zshenv" ] && source "$ZDOTDIR/.zshenv"',
            'ZDOTDIR=$__ghost_zdotdir',
            '',
        ].join('\n'));
        fs.writeFileSync(path.join(this.zdotdir, '.zshrc'), [
            'ZDOTDIR=${GHOST_USER_ZDOTDIR:-$HOME}',
            '[ -f "$ZDOTDIR/.zshrc" ] && source "$ZDOTDIR/.zshrc"',
            '__ghost_preexec() { __ghost_cmd=$1; printf \'\\033]7772;B\\007\' }',
            '__ghost_precmd() {',
            '  local code=$?',
            '  [ -n "$__ghost_cmd" ] && printf \'\\033]7772;E;%s;%s\\007\' "$code" "$__ghost_cmd"',
            '  __ghost_cmd=',
            '}',
            'preexec_functions+=(__ghost_preexec)',
            'precmd_functions=(__ghost_precmd $precmd_functions)',
            '',
        ].join('\n'));
    }
}

export type { FinishedCommand };
