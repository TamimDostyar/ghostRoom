import { Ollama } from 'ollama';

import { MODEL } from '../configuration/config';
import { OllamaProbe } from '../configuration/ollamaProbe';
import { BaseArtificialIntelligence } from './baseai';
import type { ChatTurn } from './baseai';

export class OllamaIntelligence extends BaseArtificialIntelligence{
    readonly name = MODEL;
    private ollama = new Ollama();
    private probe = new OllamaProbe();

    async runPrompt(prompt: string): Promise<string>{
        const response = await this.ollama.generate({
            model: MODEL,
            system: await this.readBaseSkill(),
            prompt,
        });
        return response.response ?? '';
    }

    // History goes in as real user/assistant turns, not one flattened prompt, so the model remembers the session.
    async runChat(turns: ChatTurn[]): Promise<string>{
        const response = await this.ollama.chat({
            model: MODEL,
            messages: [{ role: 'system', content: await this.readBaseSkill() }, ...turns],
        });
        return response.message?.content ?? '';
    }

    isAvailable(): Promise<boolean>{
        return this.probe.isServerRunning();
    }
}
