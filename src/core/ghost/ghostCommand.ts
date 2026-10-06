import type { CommandOutput } from './commandOutput';

export abstract class GhostCommand{
    constructor(readonly usage: string){}

    // Returns the lines to show in the terminal right away.
    abstract run(args: string[], out: CommandOutput): string[];
}

export class QuickCommand extends GhostCommand{
    constructor(usage: string, private handler: (args: string[]) => string[]){
        super(usage);
    }

    run(args: string[]): string[]{
        return this.handler(args);
    }
}

// For slow work: nothing is shown right away, lines are printed as they arrive, then the prompt is redrawn.
export class BackgroundCommand extends GhostCommand{
    constructor(usage: string, private handler: (args: string[], out: CommandOutput) => Promise<void>){
        super(usage);
    }

    run(args: string[], out: CommandOutput): string[]{
        this.handler(args, out)
            .catch((error) => out.print(`ghost: ${(error as Error).message}`))
            .finally(() => out.promptReady());
        return [];
    }
}
