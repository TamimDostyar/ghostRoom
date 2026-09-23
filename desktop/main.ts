// Electron entry: opens the window and connects the UI to the real shell.
import { app, BrowserWindow, ipcMain } from 'electron'
import { join } from 'path'
import Terminal from '../src/core/terminal/terminal'
import {SystemPlayer} from '../app'


// create folder for test
let player = new SystemPlayer();
let root = player.ensureGhostRoot()


let terminal: Terminal | null = null


ipcMain.on('terminal:start', (event, cols: number, rows: number) => {
  terminal?.kill()
  terminal = new Terminal({ cols, rows, cwd: root })
  terminal.onData((data) => {
    if (!event.sender.isDestroyed()) event.sender.send('terminal:data', data)
  })
  terminal.start()
})
ipcMain.on('terminal:write', (_event, data: string) => terminal?.write(data))
ipcMain.on('terminal:resize', (_event, cols: number, rows: number) => terminal?.resize(cols, rows))

function createWindow(): void {
  const win = new BrowserWindow({
    width: 1400,
    height: 860,
    backgroundColor: '#05090b',
    webPreferences: { preload: join(__dirname, '../preload/preload.js') }
  })
  win.on('closed', () => terminal?.kill())

  if (process.env.ELECTRON_RENDERER_URL) {
    win.loadURL(process.env.ELECTRON_RENDERER_URL)
  } else {
    win.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

app.whenReady().then(createWindow)
app.on('window-all-closed', () => app.quit())
