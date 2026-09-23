import { Ollama } from "ollama";
import {MODEL, OLLAMA_URL} from "../../core/configuration/config"

class ArtificialIntelligence{
    private ollama;
    private prompt; // projected to be edited

    constructor(){
        this.ollama = new Ollama();
        this.prompt = "hello world";
    }
    async runSystemModel(): Promise<string> {
        const response = await this.ollama.generate({
                model: MODEL,
                prompt: this.prompt
            })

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