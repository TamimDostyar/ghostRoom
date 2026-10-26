import fs from 'node:fs/promises';
import path from 'node:path';
import { ATTACH_DATA, compileConfig, loadConfiguration } from '../configuration/config';

export class EditConfiguration {
    private readonly filePath: string;
    private readonly backupPath: string;

    constructor(
        folderPath: string,
        private readonly openEditor: (filePath: string, content: string) => void,
        private readonly onChanged: () => void = () => {}
    ) {
        this.filePath = path.join(folderPath, 'config.json');
        this.backupPath = path.join(folderPath, 'BACKUP-FILE.json');
    }

    async compile(): Promise<void> {
        await fs.mkdir(path.dirname(this.filePath), { recursive: true });
        try {
            await fs.access(this.filePath);
        } catch (error) {
            if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
                throw new Error(`Cannot access configuration: ${(error as Error).message}`);
            }
            await compileConfig(this.filePath, ATTACH_DATA);
        }

        await this.ensureDefaultBackup();
        this.openEditor(this.filePath, await fs.readFile(this.filePath, 'utf8'));
    }

    async save(content: string): Promise<void> {
        try {
            const parsed = JSON.parse(removeTrailingCommas(content));
            if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
                throw new Error('Configuration must be a JSON object.');
            }
            await compileConfig(this.filePath, parsed);
        } catch (error) {
            throw new Error(`Invalid JSON: ${(error as Error).message}.`);
        }
        loadConfiguration(path.dirname(this.filePath));
        this.onChanged();
    }

    async restoreDefaults(): Promise<string> {
        await this.ensureDefaultBackup();
        const content = await fs.readFile(this.backupPath, 'utf8');
        await fs.writeFile(this.filePath, content, 'utf8');
        loadConfiguration(path.dirname(this.filePath));
        this.onChanged();
        return content;
    }

    private async ensureDefaultBackup(): Promise<void> {
        try {
            await fs.access(this.backupPath);
        } catch (error) {
            if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
                throw new Error(`Cannot access default configuration: ${(error as Error).message}`);
            }
            await compileConfig(this.backupPath, ATTACH_DATA);
        }
    }

    get path(): string {
        return this.filePath;
    }
}

function removeTrailingCommas(content: string): string {
    let inString = false;
    let escaped = false;
    return [...content].filter((character, index) => {
        if (inString) {
            if (escaped) escaped = false;
            else if (character === '\\') escaped = true;
            else if (character === '"') inString = false;
            return true;
        }
        if (character === '"') {
            inString = true;
            return true;
        }
        if (character !== ',') return true;
        const next = content.slice(index + 1).match(/\S/)?.[0];
        return next !== '}' && next !== ']';
    }).join('');
}