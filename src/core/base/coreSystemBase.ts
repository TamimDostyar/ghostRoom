import { exec } from 'child_process';
import { promisify } from 'util';

import { DEVICE_TYPE } from '../configuration/config';

const run = promisify(exec);

export class CoreSystemBase{
    async deviceType(): Promise<string>{
        const { stdout } = await run(DEVICE_TYPE);
        return stdout.includes("Darwin") ? "MacOS" : "NOT MACOS";
    }
}

void new CoreSystemBase().deviceType();
