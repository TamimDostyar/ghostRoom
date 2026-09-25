import { Ollama } from "ollama";
import { MODEL, OLLAMA_URL } from "../configuration/config";
import { BaseArtificialIntelligence } from "./baseai";
import type { GhostModel } from "./router";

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

    async isAvailable(): Promise<boolean>{
        try {
            return (await fetch(OLLAMA_URL)).ok;
        } catch {
            return false;
        }
    }
}
