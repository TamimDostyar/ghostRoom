const OLLAMA_PORT = 11434;

// export const MODEL = 'kala185/CyberKiller:0.1';

export const DOWNLOADBLE_LIST = ["gemma4:31b-cloud", "granite4:3b", "kala185/CyberKiller:0.1"] 
export const PULL_MODEL_X = `ollama pull`;

export const DEFAULT_MODEL= DOWNLOADBLE_LIST[0];
export const OLLAMA_URL = `http://127.0.0.1:${OLLAMA_PORT}/api/tags`;

export const WHICH_OLLAMA = 'which ollama';
export const OLLAMA_MODELS = 'ollama list';
export const OLLAMA_PULL_MODEL = `ollama pull ${DEFAULT_MODEL}`;
export const WHICH_BREW = 'which brew';
export const DOWNLOAD_OLLAMA = 'brew install ollama';
