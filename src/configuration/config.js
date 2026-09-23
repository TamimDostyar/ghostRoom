"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.DEVICE_TYPE = exports.OLLAMA_URL = exports.MODEL = void 0;
var PORT = 11434;
var MODEL = "granite4:3b";
exports.MODEL = MODEL;
var OLLAMA_URL = "http://127.0.0.1:".concat(PORT, "/api/tags");
exports.OLLAMA_URL = OLLAMA_URL;
// commands
var DEVICE_TYPE = "uname -a";
exports.DEVICE_TYPE = DEVICE_TYPE;
