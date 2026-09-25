import { contextBridge, ipcRenderer } from 'electron'

const terminal = {
  start: (cols: number, rows: number) => ipcRenderer.send('terminal:start', cols, rows),
  write: (data: string) => ipcRenderer.send('terminal:write', data),
  resize: (cols: number, rows: number) => ipcRenderer.send('terminal:resize', cols, rows),
  onData: (listener: (data: string) => void) =>
    ipcRenderer.on('terminal:data', (_event, data: string) => listener(data))
}

type ChatMessage = { from: 'user' | 'ghost' | 'terminal', text: string }
type ChatStatus = { label: string, progress?: number }
type ChatReply = { text: string, confirm?: { id: number, commands: string[] } }

const chat = {
  send: (text: string): Promise<ChatReply> => ipcRenderer.invoke('chat:send', text),
  confirm: (id: number, run: boolean): Promise<string> => ipcRenderer.invoke('chat:confirm', id, run),
  onLoad: (listener: (messages: ChatMessage[]) => void) =>
    ipcRenderer.on('chat:load', (_event, messages) => listener(messages)),
  onMessage: (listener: (message: ChatMessage) => void) =>
    ipcRenderer.on('chat:message', (_event, message) => listener(message)),
  onStatus: (listener: (status: ChatStatus | null) => void) =>
    ipcRenderer.on('chat:status', (_event, status) => listener(status)),
  setDriver: (on: boolean) => ipcRenderer.send('chat:driver', on),
  onDriver: (listener: (on: boolean) => void) =>
    ipcRenderer.on('chat:driver', (_event, on: boolean) => listener(on))
}

export type TerminalApi = typeof terminal
export type ChatApi = typeof chat

contextBridge.exposeInMainWorld('terminal', terminal)
contextBridge.exposeInMainWorld('chat', chat)
