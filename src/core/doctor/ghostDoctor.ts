import { BaseArtificialIntelligence } from '../bot/baseai';
import { exec } from 'child_process';
import { promisify } from 'util';
import { MODEL, WHICH_LLAMA } from '../configuration/config';
import { QwenIntelligence } from '../bot/qwen';

const run = promisify(exec);

export interface Requirement{
    readonly name: string;
    isInstalled(): Promise<boolean>;
}

export class OllamaRequirement implements Requirement{
    readonly name = 'ollama';
    private ai = new BaseArtificialIntelligence();

    async isInstalled(): Promise<boolean>{
        return (await this.ai.checkOllamaExists()).exists;
    }
}

export class ModelRequirement implements Requirement{
    readonly name = MODEL;
    private ai = new BaseArtificialIntelligence();

    async isInstalled(): Promise<boolean>{
        return !(await this.ai.checkOllamaExists()).needsDownload;
    }
}

export class LlamaRequirement implements Requirement{
    readonly name = 'llama.cpp';

    isInstalled(): Promise<boolean>{
        return run(WHICH_LLAMA).then(() => true, () => false);
    }
}

export class QwenRequirement implements Requirement{
    private qwen: QwenIntelligence;
    readonly name: string;

    constructor(modelsRoot: string){
        this.qwen = new QwenIntelligence(modelsRoot);
        this.name = this.qwen.name;
    }

    async isInstalled(): Promise<boolean>{
        return this.qwen.hasModel();
    }
}

export class GhostDoctor{
    private requirements: Requirement[];

    constructor(modelsRoot: string){
        this.requirements = [new LlamaRequirement(), new QwenRequirement(modelsRoot), new OllamaRequirement(), new ModelRequirement()];
    }

    async check(): Promise<string[]>{
        return Promise.all(this.requirements.map(async (requirement) =>
            `${requirement.name} ${await requirement.isInstalled() ? 'ok' : 'missing, run: ghost --install-requirements'}`
        ));
    }
}
