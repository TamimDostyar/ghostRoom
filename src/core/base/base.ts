import { exec } from 'child_process';
import { promisify } from 'util';

import { DEVICE_TYPE, OLLAMA_MODELS, OLLAMA_PULL_MODEL, WHICH_OLLAMA, DOWNLOAD_OLLAMA, MODEL } from '../configuration/config';

interface OllamaData{
    name: string,
    exists: boolean,
    needsDownload: boolean,
    model: string,
}

interface StatusMessage{
    needsDownload: boolean,
    command: string,
    model: string,
}
class BaseSystem{


    async systemManager(): Promise<string>{
        

        return "system manager" // projected to be deleted
    }

    async deviceType(): Promise<string>{
        const outputDeviceType = promisify(exec);
        const {stdout, stderr} = await outputDeviceType(DEVICE_TYPE);
        if (typeof stdout == "string" && stdout.includes("Darwin")){
            return "MacOS"
        }
        return "NOT MACOS";

    }


    async checkOllamaExists(): Promise<OllamaData>{
        
        const checkIfOllamaExists = promisify(exec);
        const whichOllama = await checkIfOllamaExists(WHICH_OLLAMA);
        const ollamaModel = await checkIfOllamaExists(OLLAMA_MODELS);

        if (!(whichOllama.stdout.includes("not") || whichOllama.stdout.includes("found")) || ollamaModel.stdout.includes(MODEL)){
            return {name: "Ollama", exists: true, needsDownload: false, model: MODEL}
        }
    
        return {name: "Not Found", exists: false, needsDownload: true, model: ""}
    }

    async status(): Promise<StatusMessage> {
        const data = await this.checkOllamaExists();

        if (data.exists == false && data.needsDownload == true){
            return {needsDownload: true, command: DOWNLOAD_OLLAMA, model: MODEL}
        }

        return {needsDownload: false, command: "Already exists", model: "No need to download again"}

    }


}



async function main(){
    const player = new BaseSystem();
    const playRunner = await player.deviceType();
    const checkIfOllamaExists = await player.checkOllamaExists();
    const checkStatus = await player.status();
    // console.log(playRunner)
    console.log(checkIfOllamaExists);
    console.log(checkStatus);
}

main()