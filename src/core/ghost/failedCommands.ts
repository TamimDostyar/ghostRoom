import type { FinishedCommand } from '../terminal/shellIntegration';
import type { Session } from '../session/session';

interface FailedCommand{
    command: FinishedCommand,
    session: Session,
}

export class FailedCommands{
    private static readonly KEEP = 50;

    private failures = new Map<number, FailedCommand>();
    private nextId = 0;

    add(command: FinishedCommand, session: Session): number{
        const id = this.nextId++;
        this.failures.set(id, { command, session });
        this.failures.delete(id - FailedCommands.KEEP);
        return id;
    }

    take(id: number): FailedCommand | undefined{
        const failure = this.failures.get(id);
        this.failures.delete(id);
        return failure;
    }
}
