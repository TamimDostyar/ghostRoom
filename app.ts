import fs from 'node:fs';
import path from 'node:path';

export class SystemPlayer{
    readonly ghostRoot = SystemPlayer.ensureDir(path.join('/tmp', 'ghost'));
    readonly sessionRoot = SystemPlayer.ensureDir(path.join('/tmp', 'session'));

    private static ensureDir(dir: string): string{
        fs.mkdirSync(dir, { recursive: true });
        return dir;
    }
}
