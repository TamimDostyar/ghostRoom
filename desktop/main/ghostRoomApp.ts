import { BrowserWindow, Menu } from 'electron'
import { join } from 'path'
import { AppPaths } from '../../src/core/configuration/paths'
import { DOWNLOADABLE_MODELS } from '../../src/core/configuration/config'
import { OllamaInstaller } from '../../src/core/configuration/ollamaInstaller'
import { GhostAssistant } from '../../src/core/bot/assistant'
import { ModelRouter } from '../../src/core/bot/router'
import { OllamaIntelligence } from '../../src/core/bot/ollamaIntelligence'
import { GhostCommands } from '../../src/core/ghost/ghostCommands'
import { ModelCommands } from '../../src/core/ghost/modelCommands'
import { ReportStore } from '../../src/core/report/report'
import { Conversation } from '../../src/core/session/conversation'
import { SessionStore } from '../../src/core/session/session'
import { Database } from '../../src/core/storage/database'
import { ShellIntegration } from '../../src/core/terminal/shellIntegration'
import { TerminalHost } from './terminalHost'
import { ChatHost } from './chatHost'

export class GhostRoomApp {
  private static readonly REPORT_INTERVAL_MS = 3 * 60 * 1000

  private readonly paths = new AppPaths()
  private readonly database = new Database(this.paths.dataRoot)
  private readonly conversation = new Conversation(new SessionStore(this.paths.sessionRoot, this.database))
  private readonly reports = new ReportStore(this.paths.dataRoot, this.database)
  private readonly installer = new OllamaInstaller()
  private readonly router = new ModelRouter(DOWNLOADABLE_MODELS.map((name) => new OllamaIntelligence(name)))
  private readonly models = new ModelCommands(this.router)
  private readonly assistant = new GhostAssistant(this.router)
  private readonly ghost = new GhostCommands(this.paths, this.conversation, this.reports, this.models)
  private readonly terminals = new TerminalHost(this.ghost, new ShellIntegration(this.paths.appRoot), this.paths.workingDir)
  private readonly chat = new ChatHost(this.conversation, this.reports, this.assistant, this.terminals)
  private window: BrowserWindow | null = null

  start(): void {
    this.buildMenu()
    this.connectEvents()
    this.createWindow()
    setInterval(() => void this.writeReports(), GhostRoomApp.REPORT_INTERVAL_MS)
  }

  private connectEvents(): void {
    this.terminals.onCommandFinished((command, sender) => void this.chat.explainCommand(command, sender))
    this.assistant.onStatus((status) => this.send('chat:status', status))
    this.models.onDownload((label) => this.send('chat:status', label && { label }))
    this.conversation.onSessionChanged((session) => this.send('chat:load', session.messages))
    this.conversation.onDriverChanged((on) => this.send('chat:driver', on))
  }

  private createWindow(): void {
    this.window = new BrowserWindow({
      width: 1400,
      height: 860,
      backgroundColor: '#020604',
      webPreferences: { preload: join(__dirname, '../preload/preload.js') }
    })
    this.window.on('closed', () => this.terminals.killAll())
    this.window.webContents.once('did-finish-load', () => void this.prepareModel())

    if (process.env.ELECTRON_RENDERER_URL) {
      this.window.loadURL(process.env.ELECTRON_RENDERER_URL)
    } else {
      this.window.loadFile(join(__dirname, '../renderer/index.html'))
    }
  }

  private send(channel: string, ...args: unknown[]): void {
    if (this.window && !this.window.isDestroyed()) this.window.webContents.send(channel, ...args)
  }

  private async prepareModel(): Promise<void> {
    await this.installer.install((line) => this.send('chat:status', { label: line }))
    await this.assistant.load()
  }

  private async writeReports(): Promise<void> {
    for (const sessionId of this.reports.pendingSessions()) {
      await this.reports.flush(sessionId, (activity) => this.assistant.summarize(activity))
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
