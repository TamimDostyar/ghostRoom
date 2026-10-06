import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

export class LoginEnvironment{
    private static readonly MARKER = '__GHOST_PATH__';
    private static readonly TIMEOUT_MS = 5000;
    private static readonly FALLBACK_PATHS = ['/opt/homebrew/bin', '/opt/homebrew/sbin', '/usr/local/bin'];

    async apply(): Promise<void>{
        const loginPath = await this.loginPath();
        const extra = loginPath ? loginPath.split(':') : LoginEnvironment.FALLBACK_PATHS;
        process.env.PATH = LoginEnvironment.merge(extra, (process.env.PATH ?? '').split(':'));
    }

    private async loginPath(): Promise<string | null>{
        if (process.platform === 'win32'){
            return null;
        }
        const marker = LoginEnvironment.MARKER;
        try {
            const { stdout } = await execFileAsync(
                process.env.SHELL || '/bin/zsh',
                ['-ilc', `printf '${marker}%s${marker}' "$PATH"`],
                { timeout: LoginEnvironment.TIMEOUT_MS },
            );
            return stdout.split(marker)[1] || null;
        } catch {
            return null;
        }
    }

    private static merge(first: string[], second: string[]): string{
        return [...new Set([...first, ...second].filter((dir) => dir !== ''))].join(':');
    }
}
