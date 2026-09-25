import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export interface GhostPaths{
    readonly appRoot: string;
    readonly dataRoot: string;
    readonly sessionRoot: string;
}

export class SystemPlayer implements GhostPaths{
    readonly appRoot = SystemPlayer.ensureDir(path.join(os.homedir(), 'Library', 'Application Support', 'GhostRoom'));
    readonly dataRoot = SystemPlayer.ensureDir(path.join('/tmp', 'ghost'));
    readonly sessionRoot = SystemPlayer.ensureDir(path.join('/tmp', 'session'));
    readonly workingDir = SystemPlayer.ensureDir(path.join(os.homedir(), 'ghostroom'));

    private static ensureDir(dir: string): string{
        fs.mkdirSync(dir, { recursive: true });
        return dir;
    }
}
