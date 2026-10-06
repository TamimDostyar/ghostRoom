import { Ollama } from 'ollama';

import { DEFAULT_MODEL } from '../configuration/config';
import { OllamaProbe } from '../configuration/ollamaProbe';
import { BaseArtificialIntelligence } from './baseai';
import type { ChatTurn } from './baseai';

export class OllamaIntelligence extends BaseArtificialIntelligence{
    private ollama = new Ollama();
    private probe = new OllamaProbe();

    constructor(readonly name: string = DEFAULT_MODEL){
        super();
    }

    async runPrompt(prompt: string): Promise<string>{
        const response = await this.ollama.generate({
            model: this.name,
            system: await this.readBaseSkill(),
            prompt,
        });
        return response.response ?? '';
    }

    // History goes in as real user/assistant turns, not one flattened prompt, so the model remembers the session.
    async runChat(turns: ChatTurn[]): Promise<string>{
        const response = await this.ollama.chat({
            model: this.name,
            messages: [{ role: 'system', content: await this.readBaseSkill() }, ...turns],
        });
        return response.message?.content ?? '';
    }

    isAvailable(): Promise<boolean>{
        return this.probe.isServerRunning();
    }

    
}
