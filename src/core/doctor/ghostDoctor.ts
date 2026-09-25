import { BaseArtificialIntelligence } from '../bot/baseai';
import { MODEL } from '../configuration/config';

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

export class GhostDoctor{
    private requirements: Requirement[];

    constructor(){
        this.requirements = [new OllamaRequirement(), new ModelRequirement()];
    }

    async check(): Promise<string[]>{
        return Promise.all(this.requirements.map(async (requirement) =>
            `${requirement.name} ${await requirement.isInstalled() ? 'ok' : 'missing, run: ghost --install-requirements'}`
        ));
    }
}
