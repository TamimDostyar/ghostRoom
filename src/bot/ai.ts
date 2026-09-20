import { Ollama } from "ollama";
import {MODEL, OLLAMA_URL} from "../configuration/config"

class ArtificialIntelligence{

    // this is going to open and uspnpm add -D @types/nodee artificial ai
    private ollama;
    private prompt; // projected to be edited

    constructor(){
        this.ollama = new Ollama();
        this.prompt = "hello world";
    }
    async runSystemModel(){
        const response = await this.ollama.generate({
                model: MODEL,
                prompt: this.prompt
            })
        console.log(response.response)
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