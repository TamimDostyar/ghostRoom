import { exec } from 'node:child_process';
import { promisify } from 'node:util';

const execAsync = promisify(exec);

// Base class for anything that needs to run a shell command and inspect the result.
export class ShellRunner{
    private static readonly MAX_OUTPUT_BYTES = 64 * 1024 * 1024;

    // Returns what the command printed, or the error text if it failed.
    protected async output(command: string): Promise<string>{
        try {
            const { stdout, stderr } = await execAsync(command, { maxBuffer: ShellRunner.MAX_OUTPUT_BYTES });
            return stdout || stderr || 'Something went wrong';
        } catch (error) {
            return String(error);
        }
    }

    protected async succeeds(command: string): Promise<boolean>{
        try {
            await execAsync(command);
            return true;
        } catch {
            return false;
        }
    }
}
