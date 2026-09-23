
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

export class SystemPlayer{

    ensureGhostRoot(): string {
        const root = path.join(os.homedir(), 'ghost');
        const existed = fs.existsSync(root);
        fs.mkdirSync(root, { recursive: true });
        console.log(`${existed ? 'Folder already available' : 'Folder created'}: ${root}`);
        return root;
    }
}