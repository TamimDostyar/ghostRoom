const OLLAMA_PORT = 11434;

// export const MODEL = 'kala185/CyberKiller:0.1';
export const MODEL= "gemma4:31b-cloud"
export const OLLAMA_URL = `http://127.0.0.1:${OLLAMA_PORT}/api/tags`;

export const WHICH_OLLAMA = 'which ollama';
export const OLLAMA_MODELS = 'ollama list';
export const OLLAMA_PULL_MODEL = `ollama pull ${MODEL}`;
export const WHICH_BREW = 'which brew';
export const DOWNLOAD_OLLAMA = 'brew install ollama';
