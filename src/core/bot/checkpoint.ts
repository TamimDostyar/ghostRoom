import { BaseArtificialIntelligence } from "./baseai";
import path from 'node:path';
import fs from 'node:fs/promises';
import { existsSync } from 'node:fs';




class Steps{
    readonly request: string;
    constructor(request: string){
        this.request = request;
    }

    generateSubSearch(fileDirs: any){
        const newPrompt = `
        CHECKPOINT: You are seeing this because user has requested you to use a skill.
        User has asked or looking to get ^---${this.request}---^ done!

        List of skills ${fileDirs}.

        A user request maybe vague such as decryption, you may only return the type of skill such as hashing-dehash.
        Make your best guess.

        If any of the user request skill match what the user is requesting, return name of that skill only and nothing else.
        Else, only return Null if none of the request's skill is in the directory.
        `

        if (newPrompt == 'Null'){
            return "Skill is not available just proceeding with the best effort";
        }
        return newPrompt;
    }

    reviewSkill(subSearch: any, filePath: string, fileDirs: any){
        if (subSearch in fileDirs){
            const skill = fs.readFile(filePath);
            return skill;
        }
        return "skill can't be read at this time"
    }


}

export abstract class Checkpoint extends BaseArtificialIntelligence{




    private readonly request;
    
    constructor(request: string){
        super();
        this.request = request;
    }

    // checks is the filename the model already read
    private static checks(checked: any){
        const checks = [];
        checks.push(checked)

        return checks;
    }
    // skilll is the the entire skills of that file as a list for the model to review
    private static skills(skill: any){
        const skills = []
        skills.push(skill);
        return skill;

    }
    protected firstCheckPoint(){
        const step = new Steps(this.request);
        const skillDirectory = BaseArtificialIntelligence.findSkillsDir();
        const skillList = fs.readdir(skillDirectory);

        if (!skillList){
            return "File not found"
        }

        const subSearch = step.generateSubSearch(skillDirectory);
        for (const start of [__dirname, process.cwd()]){
            for (let dir = start; path.dirname(dir) !== dir; dir = path.dirname(dir)){
                const candidate = path.join(dir, 'src', 'skills', subSearch)
                if (existsSync(candidate)){
                    const skill = step.reviewSkill(subSearch, candidate, skillDirectory);
                    Checkpoint.checks(subSearch);
                    Checkpoint.skills(skill);
                    return skill;
                }
                return "candidate not found";
            }
        }
        
        return;
    }
    
}