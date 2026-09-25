import { Ollama } from "ollama";
import { MODEL, OLLAMA_URL } from "../configuration/config";
import { BaseArtificialIntelligence } from "./baseai";

export class OllamaIntelligence extends BaseArtificialIntelligence{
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
