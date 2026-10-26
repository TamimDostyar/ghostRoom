import fs from 'node:fs/promises';
import fsSync from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const OLLAMA_PORT = 11434;

const DEFAULT_DOWNLOADABLE_MODELS = ['gemma4:31b-cloud', 'granite4:3b', 'beam:cloud'];
const DEFAULT_OLLAMA_URL = `http://127.0.0.1:${OLLAMA_PORT}/api/tags`;

export let DOWNLOADABLE_MODELS = [...DEFAULT_DOWNLOADABLE_MODELS];
export let DEFAULT_MODEL = DOWNLOADABLE_MODELS[0];
export let OLLAMA_URL = DEFAULT_OLLAMA_URL;
export let WHICH_OLLAMA = 'which ollama';
export let OLLAMA_MODELS = 'ollama list';
export let OLLAMA_PULL = 'ollama pull';
export let WHICH_BREW = 'which brew';
export let DOWNLOAD_OLLAMA = 'brew install ollama';

export const ATTACH_DATA = {
    DOWNLOADABLE_MODELS,
    DEFAULT_MODEL,
    OLLAMA_URL,
    WHICH_OLLAMA,
    Ollama_models: OLLAMA_MODELS,
    Ollama_pull: OLLAMA_PULL
};

export function loadConfiguration(folderPath = path.join(os.homedir(), 'Library', 'Application Support', 'GhostRoom')): void {
    const filePath = path.join(folderPath, 'config.json');
    if (!fsSync.existsSync(filePath)) return;

    let value: unknown;
    try {
        value = JSON.parse(fsSync.readFileSync(filePath, 'utf8'));
    } catch (error) {
        console.warn(`Unable to load configuration from ${filePath}: ${(error as Error).message}`);
        return;
    }

    if (!isConfiguration(value)) {
        console.warn(`Unable to load configuration from ${filePath}: invalid configuration shape`);
        return;
    }

    DOWNLOADABLE_MODELS = value.DOWNLOADABLE_MODELS;
    DEFAULT_MODEL = value.DEFAULT_MODEL;
    OLLAMA_URL = value.OLLAMA_URL;
    WHICH_OLLAMA = value.WHICH_OLLAMA;
    OLLAMA_MODELS = value.Ollama_models;
    OLLAMA_PULL = value.Ollama_pull;
}

function isConfiguration(value: unknown): value is {
    DOWNLOADABLE_MODELS: string[];
    DEFAULT_MODEL: string;
    OLLAMA_URL: string;
    WHICH_OLLAMA: string;
    Ollama_models: string;
    Ollama_pull: string;
} {
    if (value === null || typeof value !== 'object' || Array.isArray(value)) return false;
    const config = value as Record<string, unknown>;
    return Array.isArray(config.DOWNLOADABLE_MODELS)
        && config.DOWNLOADABLE_MODELS.length > 0
        && config.DOWNLOADABLE_MODELS.every((model) => typeof model === 'string')
        && typeof config.DEFAULT_MODEL === 'string'
        && config.DOWNLOADABLE_MODELS.includes(config.DEFAULT_MODEL)
        && typeof config.OLLAMA_URL === 'string'
        && typeof config.WHICH_OLLAMA === 'string'
        && typeof config.Ollama_models === 'string'
        && typeof config.Ollama_pull === 'string';
}

export async function compileConfig(filePath: string, data: unknown = ATTACH_DATA): Promise<void> {
    await fs.writeFile(filePath, JSON.stringify(data, null, 4) + '\n', 'utf8');
}