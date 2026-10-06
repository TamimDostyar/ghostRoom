import { BrowserWindow, Menu } from 'electron'
import type { WebContents } from 'electron'
import { join } from 'path'
import { AppPaths } from '../../src/core/configuration/paths'
import { GhostAssistant } from '../../src/core/bot/assistant'
import { ModelRouter } from '../../src/core/bot/router'
import { OllamaIntelligence } from '../../src/core/bot/ollamaIntelligence'
import { DOWNLOADBLE_LIST } from '../../src/core/configuration/config'
import { GhostCommands } from '../../src/core/ghost/ghostCommands'
import { ShellIntegration } from '../../src/core/terminal/shellIntegration'
import { TerminalHost } from './terminalHost'
import { ChatHost } from './chatHost'

export class GhostRoomApp {
  private static readonly REPORT_INTERVAL_MS = 3 * 60 * 1000

  private readonly paths = new AppPaths()
  private readonly router = new ModelRouter(DOWNLOADBLE_LIST.map((name) => new OllamaIntelligence(name)))
  private readonly ghost = new GhostCommands(this.paths, this.router)
  private readonly assistant = new GhostAssistant(this.router)
  private readonly terminals: TerminalHost
  private readonly chat: ChatHost

  constructor() {
    const shell = new ShellIntegration(this.paths.appRoot)
    this.terminals = new TerminalHost(this.ghost, shell, this.paths.workingDir, (command, sender) =>
      void this.chat.explainCommand(command, sender)
    )
    this.chat = new ChatHost(this.ghost, this.assistant, this.terminals)
  }

  start(): void {
    this.buildMenu()
    this.createWindow()
    setInterval(() => void this.writeReports(), GhostRoomApp.REPORT_INTERVAL_MS)
  }

  private createWindow(): void {
    const win = new BrowserWindow({
      width: 1400,
      height: 860,
      backgroundColor: '#020604',
      webPreferences: { preload: join(__dirname, '../preload/preload.js') }
    })
    win.on('closed', () => this.terminals.killAll())
    this.assistant.onStatus((status) => {
      if (!win.isDestroyed()) win.webContents.send('chat:status', status)
    })
    this.ghost.onDownload((label) => {
      if (!win.isDestroyed()) win.webContents.send('chat:status', label && { label })
    })
    win.webContents.once('did-finish-load', () => void this.prepareModel(win.webContents))

    if (process.env.ELECTRON_RENDERER_URL) {
      win.loadURL(process.env.ELECTRON_RENDERER_URL)
    } else {
      win.loadFile(join(__dirname, '../renderer/index.html'))
    }
  }

  private async prepareModel(sender: WebContents): Promise<void> {
    await this.ghost.installer.install((line) => {
      if (!sender.isDestroyed()) sender.send('chat:status', { label: line })
    })
    await this.assistant.load()
  }

  private async writeReports(): Promise<void> {
    for (const sessionId of this.ghost.reportStore.pendingSessions()) {
      await this.ghost.reportStore.flush(sessionId, (activity) => this.assistant.summarize(activity))
    }
  }

  // No "Close Window" item, so Cmd+W reaches the renderer and closes a tab instead.
  private buildMenu(): void {
    Menu.setApplicationMenu(Menu.buildFromTemplate([
      ...(process.platform === 'darwin' ? [{ role: 'appMenu' as const }] : []),
      { role: 'editMenu' },
      {
        label: 'View',
        submenu: [{ role: 'reload' }, { role: 'toggleDevTools' }, { type: 'separator' }, { role: 'togglefullscreen' }]
      },
      { label: 'Window', submenu: [{ role: 'minimize' }, { role: 'zoom' }] }
    ]))
  }
}
