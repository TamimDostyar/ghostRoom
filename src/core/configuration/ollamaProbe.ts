import { ShellRunner } from '../base/shellRunner';
import { MODEL, OLLAMA_MODELS, OLLAMA_URL, WHICH_OLLAMA } from './config';

// Answers "is Ollama ready?" questions without changing anything on the system.
export class OllamaProbe extends ShellRunner{
    isInstalled(): Promise<boolean>{
        return this.succeeds(WHICH_OLLAMA);
    }

    async hasModel(): Promise<boolean>{
        if (!(await this.isInstalled())){
            return false;
        }
        const models = await this.output(OLLAMA_MODELS);
        return models.includes(MODEL);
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
