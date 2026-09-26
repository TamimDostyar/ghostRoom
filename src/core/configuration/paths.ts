import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

// Every folder GhostRoom reads or writes. Each one is created on startup if missing.
export class AppPaths{
    readonly appRoot = AppPaths.ensureDir(path.join(os.homedir(), 'Library', 'Application Support', 'GhostRoom'));
    readonly dataRoot = AppPaths.ensureDir(path.join('/tmp', 'ghost'));
    readonly sessionRoot = AppPaths.ensureDir(path.join('/tmp', 'session'));
    readonly workingDir = AppPaths.ensureDir(path.join(os.homedir(), 'ghostroom'));

    private static ensureDir(dir: string): string{
        fs.mkdirSync(dir, { recursive: true });
        return dir;
    }
}
