import { exec, spawn } from 'child_process';
import { promisify } from 'util';
import { WHICH_BREW, DOWNLOAD_OLLAMA, OLLAMA_PULL_MODEL, MODEL } from './config';
import { OllamaIntelligence } from '../bot/ai';

const run = promisify(exec);

export type Log = (line: string) => void;

class ExecutionSystem{
    async runCommandWithShell(cmd: string): Promise<string>{
        try {
            const { stdout, stderr } = await run(cmd, { maxBuffer: 64 * 1024 * 1024 });
            return stdout || stderr || "Something went wrong";
        } catch (error) {
            return String(error);
        }
    }

    async commandExists(cmd: string): Promise<boolean>{
        try {
            await run(cmd);
            return true;
        } catch {
            return false;
        }
    }
}

export class SystemSetupInstallation extends ExecutionSystem{
    private static readonly SERVER_WAIT_SECONDS = 15;

    private ai = new OllamaIntelligence();

    async installAll(log: Log = console.log): Promise<void>{
        await this.installOllamaToSystem(log);
    }

    async installOllamaToSystem(log: Log = console.log): Promise<void>{
        if (!(await this.installOllama(log))) return;
        if (!(await this.startServer(log))) return;
        await this.pullModel(log);
    }

    private async installOllama(log: Log): Promise<boolean>{
        if ((await this.ai.checkOllamaExists()).exists){
            log("ollama ok");
            return true;
        }
        if (!(await this.commandExists(WHICH_BREW))){
            log("Homebrew not found, install it from https://brew.sh and try again");
            return false;
        }

        log(`installing ollama: ${DOWNLOAD_OLLAMA}`);
        const output = await this.runCommandWithShell(DOWNLOAD_OLLAMA);
        if (!(await this.ai.checkOllamaExists()).exists){
            log(`ollama install failed:\n${output}`);
            return false;
        }
        log("ollama installed");
        return true;
    }

    private async startServer(log: Log): Promise<boolean>{
        if (await this.ai.isAvailable()) return true;

        log("starting ollama server");
        spawn('ollama', ['serve'], { detached: true, stdio: 'ignore' }).on('error', () => {}).unref();
        for (let second = 0; second < SystemSetupInstallation.SERVER_WAIT_SECONDS; second++){
            await new Promise((resolve) => setTimeout(resolve, 1000));
            if (await this.ai.isAvailable()) return true;
        }
        log("ollama server did not start, run: ollama serve");
        return false;
    }

    private async pullModel(log: Log): Promise<void>{
        if (!(await this.ai.checkOllamaExists()).needsDownload){
            log(`${MODEL} ok`);
            return;
        }

        log(`downloading ${MODEL}, this can take a while`);
        const output = await this.runCommandWithShell(OLLAMA_PULL_MODEL);
        const ok = !(await this.ai.checkOllamaExists()).needsDownload;
        log(ok ? `${MODEL} installed` : `${MODEL} download failed:\n${output.trim().split('\n').slice(-5).join('\n')}`);
    }
}
