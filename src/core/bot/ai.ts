import { Ollama } from "ollama";
import {MODEL, OLLAMA_URL} from "../../core/configuration/config"
import {BaseArtificialIntelligence} from "./baseai";



class ArtificialIntelligence extends BaseArtificialIntelligence{
    private ollama;
    private prompt: string;

    constructor(prompt: string){
        super()
        this.ollama = new Ollama();
        this.prompt = prompt;
    }
    async runSystemModel(): Promise<string> {
        const response = await this.ollama.generate({
            model: MODEL,
            system: (await this.readBaseSkill()) ?? "",
            prompt: this.prompt,
        });

        const responseResult = response.response;
        if (responseResult == null){
            return "";
        }
        return responseResult;
    }

    async isAvailable(): Promise<boolean> {
        try {
            const response = await fetch(OLLAMA_URL);
            return response.ok;
        } catch {
            return false;
        }
    }
}



export default ArtificialIntelligence;