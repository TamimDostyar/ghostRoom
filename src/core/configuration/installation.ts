import { createWriteStream } from 'node:fs';
import { rename } from 'node:fs/promises';
import { Readable, Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import type { ReadableStream } from 'node:stream/web';
import { exec, spawn } from 'child_process';
import { promisify } from 'util';
import { WHICH_BREW, DOWNLOAD_OLLAMA, OLLAMA_PULL_MODEL, MODEL, WHICH_LLAMA, DOWNLOAD_LLAMA, QWEN_MODEL, QWEN_PATH } from './config';
import { OllamaIntelligence } from '../bot/ai';
import { QwenIntelligence } from '../bot/qwen';
import type { Progress } from '../bot/router';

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
    private qwen: QwenIntelligence;
    private downloading: Promise<void> | null = null;

    constructor(modelsRoot: string){
        super();
        this.qwen = new QwenIntelligence(modelsRoot);
    }

    async installAll(log: Log = console.log): Promise<void>{
        await this.installQwen(log);
        await this.installOllamaToSystem(log);
    }

    async installQwen(log: Log = console.log, onProgress: Progress = () => {}): Promise<void>{
        await this.installLlama(log);
        this.downloading ??= this.downloadQwen(log, onProgress).finally(() => this.downloading = null);
        await this.downloading;
    }

    async installOllamaToSystem(log: Log = console.log): Promise<void>{
        if (!(await this.installOllama(log))) return;
        if (!(await this.startServer(log))) return;
        await this.pullModel(log);
    }

    private async downloadQwen(log: Log, onProgress: Progress): Promise<void>{
        if (this.qwen.hasModel()){
            log(`${QWEN_MODEL} ok`);
            return;
        }

        log(`downloading ${QWEN_MODEL}, this can take a while`);
        const response = await fetch(QWEN_PATH).catch(() => null);
        if (!response?.ok || !response.body){
            log(`${QWEN_MODEL} download failed: ${response?.status ?? 'network error'}`);
            return;
        }

        const total = Number(response.headers.get('content-length')) || 0;
        const partial = `${this.qwen.modelPath}.part`;
        let received = 0;
        let percent = -1;
        const progress = new Transform({
            transform(chunk: Buffer, _encoding, done){
                received += chunk.length;
                const next = total ? Math.floor(received / total * 100) : 0;
                if (next !== percent) onProgress(percent = next);
                done(null, chunk);
            },
        });

        try {
            await pipeline(Readable.fromWeb(response.body as ReadableStream), progress, createWriteStream(partial));
            await rename(partial, this.qwen.modelPath);
            log(`${QWEN_MODEL} installed`);
        } catch (error) {
            log(`${QWEN_MODEL} download failed: ${(error as Error).message}`);
        }
    }

    private async installLlama(log: Log): Promise<void>{
        if (await this.commandExists(WHICH_LLAMA)){
            log("llama.cpp ok");
            return;
        }
        log(`installing llama.cpp: ${DOWNLOAD_LLAMA}`);
        const output = await this.runCommandWithShell(DOWNLOAD_LLAMA);
        log(await this.commandExists(WHICH_LLAMA) ? "llama.cpp installed" : `llama.cpp install failed:\n${output}`);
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
