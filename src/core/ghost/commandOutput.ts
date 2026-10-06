export interface GhostTerminal{
    print(text: string): void;
    run(command: string): void;
}

// Where a ghost command writes. Bound to the terminal that ran the command, so slow commands keep printing there even after the user moves to another terminal.
export class CommandOutput{
    static readonly CLEAR_LINE = '\r\x1b[2K';

    constructor(private terminal: GhostTerminal){}

    print(text: string): void{
        this.terminal.print(text.replace(/\r?\n/g, '\r\n') + '\r\n');
    }

    // Rewrites the current line in place, for animations.
    replaceLine(text: string): void{
        this.terminal.print(CommandOutput.CLEAR_LINE + text);
    }

    // Sends an empty command so the shell draws a fresh prompt.
    promptReady(): void{
        this.terminal.run('');
    }
}
