const PORT = 11434;

// export const MODEL = "granite4:3b";
export const MODEL = "kala185/CyberKiller:0.1"
export const OLLAMA_URL = `http://127.0.0.1:${PORT}/api/tags`;

export const DEVICE_TYPE = "uname -a";
export const WHICH_OLLAMA = "which ollama";
export const OLLAMA_MODELS = "ollama list";
export const OLLAMA_PULL_MODEL = `ollama pull ${MODEL}`;
export const WHICH_BREW = "which brew";
export const DOWNLOAD_OLLAMA = "brew install ollama";
