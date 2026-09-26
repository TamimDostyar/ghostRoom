import fs from 'node:fs';
import path from 'node:path';

// Base for stores that keep one JSON file per id inside a folder.
// Ids are checked so a crafted id can never point outside that folder.
export class JsonFileStore<T>{
    private static readonly SAFE_ID = /^[\w-]+$/;

    constructor(private dir: string){
        fs.mkdirSync(this.dir, { recursive: true });
    }

    protected read(id: string): T | null{
        const file = this.fileFor(id);
        if (!file || !fs.existsSync(file)){
            return null;
        }
        return JSON.parse(fs.readFileSync(file, 'utf8'));
    }

    protected write(id: string, data: T): void{
        const file = this.fileFor(id);
        if (!file){
            throw new Error(`Invalid id: ${id}`);
        }
        fs.writeFileSync(file, JSON.stringify(data, null, 2));
    }

    protected ids(): string[]{
        return fs.readdirSync(this.dir)
            .filter((name) => name.endsWith('.json'))
            .map((name) => path.basename(name, '.json'));
    }

    private fileFor(id: string): string | null{
        return JsonFileStore.SAFE_ID.test(id) ? path.join(this.dir, `${id}.json`) : null;
    }
}
