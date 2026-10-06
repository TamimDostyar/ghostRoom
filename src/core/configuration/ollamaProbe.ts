import { ShellRunner } from '../base/shellRunner';
import { DEFAULT_MODEL, OLLAMA_MODELS, OLLAMA_URL, WHICH_OLLAMA } from './config';

export class OllamaProbe extends ShellRunner{
    isInstalled(): Promise<boolean>{
        return this.succeeds(WHICH_OLLAMA);
    }

    async hasModel(modelName: string = DEFAULT_MODEL): Promise<boolean>{
        if (!(await this.isInstalled())){
            return false;
        }
        const models = await this.output(OLLAMA_MODELS);
        return models.includes(modelName);
    }

    async isServerRunning(): Promise<boolean>{
        try {
            const response = await fetch(OLLAMA_URL);
            return response.ok;
        } catch {
            return false;
        }
    }
}
