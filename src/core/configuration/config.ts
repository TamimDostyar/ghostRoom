const PORT = 11434;

export const MODEL = "granite4:3b";
export const OLLAMA_URL = `http://127.0.0.1:${PORT}/api/tags`;

export const DEVICE_TYPE = "uname -a";
export const WHICH_OLLAMA = "which ollama";
export const OLLAMA_MODELS = "ollama list";
export const OLLAMA_PULL_MODEL = `ollama pull ${MODEL}`;
export const WHICH_BREW = "which brew";
export const DOWNLOAD_OLLAMA = "brew install ollama";

const QWEN_PORT = 8080;

export const QWEN_MODEL = "qwen3.5-4b";
export const QWEN_FILE = "Qwen3.5-4B-redteam-v4.1-Q4_K_M.gguf";
export const QWEN_PATH = "https://huggingface.co/RedTeamLab/Qwen3.5-4B-redteam-v4.1/resolve/main/Qwen3.5-4B-redteam-v4.1-Q4_K_M.gguf";
export const QWEN_URL = `http://127.0.0.1:${QWEN_PORT}`;
export const QWEN_SERVER = ["llama-server", "--port", String(QWEN_PORT), "--jinja", "-c", "16384"];
export const WHICH_LLAMA = "which llama-server";
export const DOWNLOAD_LLAMA = "brew install llama.cpp";
