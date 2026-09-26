import path from 'node:path';
import fs from 'node:fs/promises';
import { existsSync } from 'node:fs';

export interface ChatTurn{
    role: 'system' | 'user' | 'assistant';
    content: string;
}

export abstract class BaseArtificialIntelligence{
    private static readonly BASE_SKILL_FILE = 'baseStatement.md';

    abstract readonly name: string;

    abstract runPrompt(prompt: string): Promise<string>;

    abstract runChat(turns: ChatTurn[]): Promise<string>;

    abstract isAvailable(): Promise<boolean>;

    private baseSkill = path.join(BaseArtificialIntelligence.findSkillsDir(), BaseArtificialIntelligence.BASE_SKILL_FILE);

    protected async readBaseSkill(): Promise<string>{
        try {
            return await fs.readFile(this.baseSkill, 'utf8');
        } catch {
            console.warn(`Ghost base skill not found at ${this.baseSkill}; continuing without it`);
            return '';
        }
    }

    // Walks up from the bundle and the working directory until it finds src/skills.
    private static findSkillsDir(): string{
        for (const start of [__dirname, process.cwd()]){
            for (let dir = start; path.dirname(dir) !== dir; dir = path.dirname(dir)){
                const candidate = path.join(dir, 'src', 'skills');
                if (existsSync(path.join(candidate, BaseArtificialIntelligence.BASE_SKILL_FILE))){
                    return candidate;
                }
            }
        }
        return path.resolve('src', 'skills');
    }
}
