import * as pty from 'node-pty';
import os from 'os';

interface TerminalOptions{
    shell?: string,
    args?: string[],
    cwd?: string,
    cols?: number,
    rows?: number,
    env?: Record<string, string>,
}

type DataListener = (data: string) => void;
type ExitListener = (exitCode: number, signal?: number) => void;

// One pseudo-terminal running a shell.
class Terminal{
    private process: pty.IPty | null = null;
    private dataListeners: DataListener[] = [];
    private exitListeners: ExitListener[] = [];
    private options: Required<TerminalOptions>;

    constructor(options: TerminalOptions = {}){
        this.options = {
            shell: options.shell ?? Terminal.defaultShell(),
            args: options.args ?? [],
            cwd: options.cwd ?? os.homedir(),
            cols: options.cols ?? 80,
            rows: options.rows ?? 24,
            env: options.env ?? (process.env as Record<string, string>),
        };
    }

    static defaultShell(): string{
        if (process.platform === 'win32'){
            return 'powershell.exe';
        }
        return process.env.SHELL || '/bin/zsh';
    }

    start(): void{
        if (this.process){
            return;
        }
        const { shell, args, cwd, cols, rows, env } = this.options;
        this.process = pty.spawn(shell, args, {
            name: 'xterm-256color',
            cwd,
            cols,
            rows,
            env: { ...env, TERM: 'xterm-256color', COLORTERM: 'truecolor' },
        });

        this.process.onData((data) => {
            for (const listener of this.dataListeners) listener(data);
        });
        this.process.onExit(({ exitCode, signal }) => {
            this.process = null;
            for (const listener of this.exitListeners) listener(exitCode, signal);
        });
    }

    write(data: string): void{
        this.process?.write(data);
    }

    // Ctrl+U clears whatever is half-typed on the prompt before the command is entered.
    run(command: string): void{
        this.write('\x15' + command + '\r');
    }

    resize(cols: number, rows: number): void{
        if (cols > 0 && rows > 0){
            this.process?.resize(cols, rows);
        }
    }

    onData(listener: DataListener): void{
        this.dataListeners.push(listener);
    }

    onExit(listener: ExitListener): void{
        this.exitListeners.push(listener);
    }

    // The foreground program, e.g. "zsh" or "vim".
    get processName(): string | undefined{
        return this.process?.process;
    }

    kill(): void{
        this.process?.kill();
        this.process = null;
    }
}

export default Terminal;
export type { TerminalOptions };
