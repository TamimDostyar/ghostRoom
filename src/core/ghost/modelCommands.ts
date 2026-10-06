import { DOWNLOADABLE_MODELS } from '../configuration/config';
import { OllamaInstaller } from '../configuration/ollamaInstaller';
import { OllamaProbe } from '../configuration/ollamaProbe';
import { GhostDoctor } from '../doctor/ghostDoctor';
import { CommandOutput } from './commandOutput';
import type { ModelRouter } from '../bot/router';

type DownloadStatus = (label: string | null) => void;

export class ModelCommands{
    private static readonly DANCE = ['\\(^o^)/', '_(^o^)_', '/(^o^)\\', '_(^o^)_'];
    private static readonly DANCE_FRAME_MS = 300;

    private probe = new OllamaProbe();
    private installer = new OllamaInstaller();
    private doctor = new GhostDoctor();
    private downloadListener: DownloadStatus = () => {};

    constructor(private router: ModelRouter){}

    onDownload(listener: DownloadStatus): void{
        this.downloadListener = listener;
    }

    async checkRequirements(out: CommandOutput): Promise<void>{
        for (const line of await this.doctor.check()){
            out.print(line);
        }
    }

    installRequirements(out: CommandOutput): Promise<void>{
        return this.installer.install((line) => out.print(line));
    }

    // Only models that are actually installed in ollama can be used.
    async listInstalled(out: CommandOutput): Promise<void>{
        for (const name of this.router.list()){
            if (await this.probe.hasModel(name)){
                out.print(name === this.router.current.name ? `${name} (current)` : name);
            }
        }
    }

    async switchTo(out: CommandOutput, name: string | undefined): Promise<void>{
        if (!name){
            out.print('usage: ghost --model-switch MODEL_NAME');
            return;
        }
        if (!(await this.probe.hasModel(name))){
            out.print(`${name} is not installed. Download it with: ghost --getDownloadableModel ${name}`);
            return;
        }
        out.print(this.router.switch(name) ? `Switched to ${name}` : `No model named ${name}`);
    }

    async listDownloadable(out: CommandOutput): Promise<void>{
        for (const name of DOWNLOADABLE_MODELS){
            out.print(await this.probe.hasModel(name) ? `${name} (downloaded)` : name);
        }
    }

    async download(out: CommandOutput, name: string | undefined): Promise<void>{
        if (!name){
            out.print('Provide a model name. Retry and pass one of these available models');
            DOWNLOADABLE_MODELS.forEach((model) => out.print(model));
            return;
        }
        if (!DOWNLOADABLE_MODELS.includes(name)){
            out.print(`${name} is not found`);
            return;
        }

        this.downloadListener(`Downloading ${name}`);
        let frame = 0;
        const dance = setInterval(() => {
            const dancer = ModelCommands.DANCE[frame++ % ModelCommands.DANCE.length];
            out.replaceLine(`${dancer} downloading ${name}`);
        }, ModelCommands.DANCE_FRAME_MS);

        let installed = false;
        try {
            installed = await this.installer.pullModel((line) => out.print(CommandOutput.CLEAR_LINE + line), name);
        } finally {
            clearInterval(dance);
            out.replaceLine('');
            this.downloadListener(null);
        }
        if (installed){
            await this.switchTo(out, name);
        }
    }
}
