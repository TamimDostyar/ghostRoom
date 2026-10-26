import { contextBridge, ipcRenderer } from 'electron'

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

type ChatMessage = { from: 'user' | 'ghost' | 'terminal', text: string, explainId?: number }
type ChatStatus = { id: string, label: string | null }
type ChatReply = { text: string, confirm?: { id: number, commands: string[] } }

const chat = {
  hello: (): Promise<{ messages: ChatMessage[], driver: boolean }> => ipcRenderer.invoke('chat:hello'),
  send: (text: string): Promise<ChatReply> => ipcRenderer.invoke('chat:send', text),
  confirm: (id: number, run: boolean): Promise<string> => ipcRenderer.invoke('chat:confirm', id, run),
  explain: (id: number): Promise<string> => ipcRenderer.invoke('chat:explain', id),
  setDriver: (on: boolean) => ipcRenderer.send('chat:driver', on),
  onLoad: (listener: (messages: ChatMessage[]) => void) =>
    ipcRenderer.on('chat:load', (_event, messages) => listener(messages)),
  onMessage: (listener: (message: ChatMessage) => void) =>
    ipcRenderer.on('chat:message', (_event, message) => listener(message)),
  onStatus: (listener: (status: ChatStatus) => void) =>
    ipcRenderer.on('chat:status', (_event, status) => listener(status)),
  onDriver: (listener: (on: boolean) => void) =>
    ipcRenderer.on('chat:driver', (_event, on: boolean) => listener(on))
}

const config = {
  save: (filePath: string, content: string): Promise<void> => ipcRenderer.invoke('config:save', filePath, content),
  restore: (filePath: string): Promise<string> => ipcRenderer.invoke('config:restore', filePath),
  onOpen: (listener: (config: { filePath: string, content: string }) => void) =>
    ipcRenderer.on('config:open', (_event, value) => listener(value))
}

export type TerminalApi = typeof terminal
export type ChatApi = typeof chat
export type ConfigApi = typeof config
export type { ChatMessage, ChatStatus }

contextBridge.exposeInMainWorld('terminal', terminal)
contextBridge.exposeInMainWorld('chat', chat)
contextBridge.exposeInMainWorld('config', config)
