// The only functions the UI can call. Available in the UI as `window.terminal`.
import { contextBridge, ipcRenderer } from 'electron'

const terminal = {
  start: (cols: number, rows: number) => ipcRenderer.send('terminal:start', cols, rows),
  write: (data: string) => ipcRenderer.send('terminal:write', data),
  resize: (cols: number, rows: number) => ipcRenderer.send('terminal:resize', cols, rows),
  onData: (listener: (data: string) => void) =>
    ipcRenderer.on('terminal:data', (_event, data: string) => listener(data))
}

export type TerminalApi = typeof terminal

contextBridge.exposeInMainWorld('terminal', terminal)
