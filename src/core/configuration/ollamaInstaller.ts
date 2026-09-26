import { spawn } from 'node:child_process';

import { ShellRunner } from '../base/shellRunner';
import { OllamaProbe } from './ollamaProbe';
import { DOWNLOAD_OLLAMA, MODEL, OLLAMA_PULL_MODEL, WHICH_BREW } from './config';

export type Log = (line: string) => void;

// Installs Ollama, starts its server and downloads the model. Each step stops the chain if it fails.
export class OllamaInstaller extends ShellRunner{
    private static readonly SERVER_WAIT_SECONDS = 15;
    private static readonly FAILURE_TAIL_LINES = 5;

    private probe = new OllamaProbe();

    async install(log: Log): Promise<void>{
        if (!(await this.installOllama(log))){
            return;
        }
        if (!(await this.startServer(log))){
            return;
        }
        await this.pullModel(log);
    }

    private async installOllama(log: Log): Promise<boolean>{
        if (await this.probe.isInstalled()){
            log('ollama ok');
            return true;
        }
        if (!(await this.succeeds(WHICH_BREW))){
            log('Homebrew not found, install it from https://brew.sh and try again');
            return false;
        }

        log(`installing ollama: ${DOWNLOAD_OLLAMA}`);
        const output = await this.output(DOWNLOAD_OLLAMA);
        if (!(await this.probe.isInstalled())){
            log(`ollama install failed:\n${output}`);
            return false;
        }
        log('ollama installed');
        return true;
    }

    private async startServer(log: Log): Promise<boolean>{
        if (await this.probe.isServerRunning()){
            return true;
        }

        log('starting ollama server');
        spawn('ollama', ['serve'], { detached: true, stdio: 'ignore' }).on('error', () => {}).unref();
        for (let second = 0; second < OllamaInstaller.SERVER_WAIT_SECONDS; second++){
            await new Promise((resolve) => setTimeout(resolve, 1000));
            if (await this.probe.isServerRunning()){
                return true;
            }
        }
        log('ollama server did not start, run: ollama serve');
        return false;
    }

    private async pullModel(log: Log): Promise<void>{
        if (await this.probe.hasModel()){
            log(`${MODEL} ok`);
            return;
        }

        log(`downloading ${MODEL}, this can take a while`);
        const output = await this.output(OLLAMA_PULL_MODEL);
        if (await this.probe.hasModel()){
            log(`${MODEL} installed`);
            return;
        }
        const tail = output.trim().split('\n').slice(-OllamaInstaller.FAILURE_TAIL_LINES).join('\n');
        log(`${MODEL} download failed:\n${tail}`);
    }
}
