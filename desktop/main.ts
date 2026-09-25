import { app, BrowserWindow, ipcMain } from 'electron'
import type { WebContents } from 'electron'
import { join } from 'path'
import Terminal from '../src/core/terminal/terminal'
import { SystemPlayer } from '../app'
import { GhostAssistant } from '../src/core/bot/assistant'
import { ModelRouter } from '../src/core/bot/router'
import { OllamaIntelligence } from '../src/core/bot/ai'
import { QwenIntelligence } from '../src/core/bot/qwen'
import { QWEN_MODEL } from '../src/core/configuration/config'
import { GhostCommands } from '../src/core/ghost/ghostCommands'
import { DriverQueue } from '../src/core/ghost/driverQueue'
import { ShellIntegration } from '../src/core/terminal/shellIntegration'
import type { FinishedCommand } from '../src/core/terminal/shellIntegration'

process.env.PATH = ['/opt/homebrew/bin', '/usr/local/bin', process.env.PATH].join(':')

const REPORT_INTERVAL_MS = 3 * 60 * 1000
const QUIET_EXIT_CODES = [0, 130]

const player = new SystemPlayer()
const router = new ModelRouter([new QwenIntelligence(player.modelsRoot), new OllamaIntelligence()])
const ghost = new GhostCommands(player, router)
const shell = new ShellIntegration(player.appRoot)
const assistant = new GhostAssistant(router)
const driverQueue = new DriverQueue()
let terminal: Terminal | null = null

ipcMain.on('terminal:start', (event, cols: number, rows: number) => {
  terminal?.kill()
  terminal = new Terminal({
    cols, rows, cwd: player.workingDir,
    env: {
      ...(process.env as Record<string, string>),
      ...shell.env(Terminal.defaultShell()),
      PATH: `${ghost.binDir}:${process.env.PATH}`
    }
  })
  ghost.onPrint((text) => {
    if (!event.sender.isDestroyed()) event.sender.send('terminal:data', text)
  })
  terminal.onData((data) => {
    if (event.sender.isDestroyed()) return
    data = data.replace(GhostCommands.PATTERN, (_match, input: string) => runGhostCommand(input, event.sender))
    data = shell.process(data, (command) => void onCommandFinished(command, event.sender))
    event.sender.send('terminal:data', data)
  })
  terminal.start()
})
ipcMain.on('terminal:write', (_event, data: string) => terminal?.write(data))
ipcMain.on('terminal:resize', (_event, cols: number, rows: number) => terminal?.resize(cols, rows))

ipcMain.on('chat:driver', (event, on: boolean) => {
  ghost.driver = on
  event.sender.send('chat:driver', ghost.driver)
})

ipcMain.handle('chat:send', async (_event, text: string) => {
  const session = ghost.current
  ghost.record('user', text, session)
  const reply = await assistant.chat(
    text,
    session,
    ghost.driver,
    ghost.reportStore.list(session.id),
    ghost.reportStore.recentCommands(session.id)
  )
  ghost.record('ghost', reply, session)
  return { text: reply, confirm: ghost.driver ? driverQueue.queue(reply) : undefined }
})

ipcMain.handle('chat:confirm', (_event, id: number, run: boolean) => {
  const commands = driverQueue.take(id)
  if (!commands) return 'Already answered'
  if (!run) return 'Skipped'
  if (!ghost.driver) return 'Driver mode is off, nothing ran'
  commands.forEach((command) => terminal?.run(command))
  return 'Ran'
})

setInterval(async () => {
  for (const sessionId of ghost.reportStore.pendingSessions()) {
    await ghost.reportStore.flush(sessionId, (activity) => assistant.summarize(activity))
  }
}, REPORT_INTERVAL_MS)

function runGhostCommand(input: string, sender: WebContents): string {
  const { current, driver } = ghost
  const output = ghost.run(input)
  if (ghost.current !== current) sender.send('chat:load', ghost.current.messages)
  if (ghost.driver !== driver) sender.send('chat:driver', ghost.driver)
  return output
}

async function onCommandFinished(command: FinishedCommand, sender: WebContents): Promise<void> {
  if (command.command.trim().startsWith('ghost')) return
  const session = ghost.current
  const line = `$ ${command.command}${command.exitCode ? `  (exit ${command.exitCode})` : ''}`
  ghost.record('terminal', line, session)
  ghost.reportStore.record(session.id, command)
  if (!sender.isDestroyed()) sender.send('chat:message', { from: 'terminal', text: line })

  if (QUIET_EXIT_CODES.includes(command.exitCode)) return
  const reply = await assistant.explainFailure(command)
  ghost.record('ghost', reply, session)
  if (!sender.isDestroyed() && ghost.current === session) sender.send('chat:message', { from: 'ghost', text: reply })
}

async function setup(sender: WebContents): Promise<void> {
  const status = (label: string, progress?: number) => {
    if (!sender.isDestroyed()) sender.send('chat:status', { label, progress })
  }
  await ghost.installer.installQwen(
    (line) => status(line),
    (progress) => status(`downloading ${QWEN_MODEL}`, progress)
  )
  await assistant.load()
}

function createWindow(): void {
  const win = new BrowserWindow({
    width: 1400,
    height: 860,
    backgroundColor: '#05090b',
    webPreferences: { preload: join(__dirname, '../preload/preload.js') }
  })
  win.on('closed', () => terminal?.kill())
  assistant.onStatus((status) => {
    if (!win.isDestroyed()) win.webContents.send('chat:status', status)
  })
  win.webContents.once('did-finish-load', () => void setup(win.webContents))

  if (process.env.ELECTRON_RENDERER_URL) {
    win.loadURL(process.env.ELECTRON_RENDERER_URL)
  } else {
    win.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

app.whenReady().then(createWindow)
app.on('window-all-closed', () => app.quit())
