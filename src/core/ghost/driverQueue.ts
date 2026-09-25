interface PendingCommands{
    id: number,
    commands: string[],
}

export class DriverQueue{
    private static readonly RUN_LINE = /^\s*RUN:\s*`?(.+?)`?\s*$/gm;

    private pending = new Map<number, string[]>();
    private nextId = 0;

    queue(reply: string): PendingCommands | undefined{
        const commands = [...reply.matchAll(DriverQueue.RUN_LINE)].map((match) => match[1]);
        if (commands.length === 0){
            return undefined;
        }
        const id = this.nextId++;
        this.pending.set(id, commands);
        return { id, commands };
    }

    take(id: number): string[] | undefined{
        const commands = this.pending.get(id);
        this.pending.delete(id);
        return commands;
    }
}
