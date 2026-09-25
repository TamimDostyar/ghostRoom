import path from "node:path";
import fs from "node:fs/promises";
import { existsSync } from "node:fs";
import { exec } from 'child_process';
import { promisify } from 'util';

import { WHICH_OLLAMA, OLLAMA_MODELS, DOWNLOAD_OLLAMA, MODEL } from '../configuration/config';

const run = promisify(exec);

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

export class BaseArtificialIntelligence{
    private skillsPath = BaseArtificialIntelligence.findSkillsPath();
    private baseSkill = path.join(this.skillsPath, "baseStatement.md");

    private static findSkillsPath(): string{
        for (const start of [__dirname, process.cwd()]){
            for (let dir = start; ; dir = path.dirname(dir)){
                const candidate = path.join(dir, "src", "skills");
                if (existsSync(path.join(candidate, "baseStatement.md"))) return candidate;
                if (path.dirname(dir) === dir) break;
            }
        }
        return path.resolve("src", "skills");
    }

    listSkills(): Promise<string[]>{
        return fs.readdir(this.skillsPath);
    }

    async readBaseSkill(): Promise<string>{
        try {
            return await fs.readFile(this.baseSkill, "utf8");
        } catch {
            console.warn(`Ghost base skill not found at ${this.baseSkill}; continuing without it`);
            return "";
        }
    }

    async checkOllamaExists(): Promise<OllamaData>{
        try {
            await run(WHICH_OLLAMA);
        } catch {
            return { name: "Not Found", exists: false, needsDownload: true, model: "" };
        }

        const models = await run(OLLAMA_MODELS).then(({ stdout }) => stdout, () => "");
        if (models.includes(MODEL)){
            return { name: "Ollama", exists: true, needsDownload: false, model: MODEL };
        }
        return { name: "Ollama", exists: true, needsDownload: true, model: "" };
    }

    async status(): Promise<StatusMessage>{
        const { exists } = await this.checkOllamaExists();
        if (!exists){
            return { needsDownload: true, command: DOWNLOAD_OLLAMA, model: MODEL };
        }
        return { needsDownload: false, command: "Already exists", model: "No need to download again" };
    }
}
