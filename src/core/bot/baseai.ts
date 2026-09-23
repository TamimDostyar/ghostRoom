import path from "node:path"
import fs from "node:fs/promises";


export class BaseArtificialIntelligence{

    private skillsPath = path.join(path.resolve("src"), "skills");
    private baseSkill = this.skillsPath + "baseStatement.md"
    constructor(){

    }

    async listSkills(): Promise<string[]>{
        const skillsAsList = []
        const readFolder = await fs.readdir(this.skillsPath);
        if (!readFolder == null){
            for (const item in readFolder){
                skillsAsList.push(item);
            }
        } 
        return skillsAsList;
    }
    async readBaseSkill(): Promise<string>{
        const readBaseSkillFile = await fs.readFile(this.baseSkill);
        return readBaseSkillFile.toString() || "";
    }
    
}