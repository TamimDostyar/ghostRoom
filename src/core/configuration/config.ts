


let PORT = 11434
let MODEL="granite4:3b"
let OLLAMA_URL = `http://127.0.0.1:${PORT}/api/tags`



// commands
let DEVICE_TYPE:string = "uname -a"
let WHICH_OLLAMA: string = "which ollama";
let OLLAMA_MODELS: string = "ollama list"
let OLLAMA_PULL_MODEL: string = `ollama pull ${MODEL}`

// if ollama does not exist we may run this command
let DOWNLOAD_OLLAMA: string = 'brew install Ollama'

export {MODEL, OLLAMA_URL, DEVICE_TYPE, WHICH_OLLAMA, OLLAMA_MODELS, OLLAMA_PULL_MODEL, DOWNLOAD_OLLAMA};