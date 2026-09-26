import { contextBridge, ipcRenderer } from 'electron'

// The only way the renderer can reach the main process. Each channel is handled in desktop/main/.

const terminal = {
  platform: process.platform,
  start: (id: number, cols: number, rows: number) => ipcRenderer.send('terminal:start', id, cols, rows),
  write: (id: number, data: string) => ipcRenderer.send('terminal:write', id, data),
  resize: (id: number, cols: number, rows: number) => ipcRenderer.send('terminal:resize', id, cols, rows),
  focus: (id: number) => ipcRenderer.send('terminal:focus', id),
  kill: (id: number) => ipcRenderer.send('terminal:kill', id),
  onData: (listener: (id: number, data: string) => void) =>
    ipcRenderer.on('terminal:data', (_event, id: number, data: string) => listener(id, data)),
  onTitle: (listener: (id: number, title: string) => void) =>
    ipcRenderer.on('terminal:title', (_event, id: number, title: string) => listener(id, title)),
  onExit: (listener: (id: number) => void) =>
    ipcRenderer.on('terminal:exit', (_event, id: number) => listener(id))
}

type ChatMessage = { from: 'user' | 'ghost' | 'terminal', text: string }
type ChatStatus = { label: string }
type ChatReply = { text: string, confirm?: { id: number, commands: string[] } }

const chat = {
  send: (text: string): Promise<ChatReply> => ipcRenderer.invoke('chat:send', text),
  confirm: (id: number, run: boolean): Promise<string> => ipcRenderer.invoke('chat:confirm', id, run),
  setDriver: (on: boolean) => ipcRenderer.send('chat:driver', on),
  onLoad: (listener: (messages: ChatMessage[]) => void) =>
    ipcRenderer.on('chat:load', (_event, messages) => listener(messages)),
  onMessage: (listener: (message: ChatMessage) => void) =>
    ipcRenderer.on('chat:message', (_event, message) => listener(message)),
  onStatus: (listener: (status: ChatStatus | null) => void) =>
    ipcRenderer.on('chat:status', (_event, status) => listener(status)),
  onDriver: (listener: (on: boolean) => void) =>
    ipcRenderer.on('chat:driver', (_event, on: boolean) => listener(on))
}

export type TerminalApi = typeof terminal
export type ChatApi = typeof chat
export type { ChatMessage, ChatStatus }

contextBridge.exposeInMainWorld('terminal', terminal)
contextBridge.exposeInMainWorld('chat', chat)
