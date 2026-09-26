import { Ollama } from "ollama";
import { MODEL, OLLAMA_URL } from "../configuration/config";
import { BaseArtificialIntelligence } from "./baseai";
import type { ChatTurn, GhostModel } from "./router";

export class OllamaIntelligence extends BaseArtificialIntelligence implements GhostModel{
    readonly name = MODEL;
    private ollama = new Ollama();

    async runSystemModel(prompt: string = "Ready?"): Promise<string>{
        const response = await this.ollama.generate({
            model: MODEL,
            system: await this.readBaseSkill(),
            prompt,
        });
        return response.response ?? "";
    }

    // Multi-turn chat: history is handed to the model as real user/assistant
    // turns (not one flattened prompt), so it actually remembers the session.
    async runChat(turns: ChatTurn[]): Promise<string>{
        const response = await this.ollama.chat({
            model: MODEL,
            messages: [{ role: "system", content: await this.readBaseSkill() }, ...turns],
        });
        return response.message?.content ?? "";
    }

    async isAvailable(): Promise<boolean>{
        try {
            return (await fetch(OLLAMA_URL)).ok;
        } catch {
            return false;
        }
    }
}
