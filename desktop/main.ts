import { app, BrowserWindow, Menu, ipcMain } from 'electron'
import type { WebContents } from 'electron'
import { join } from 'path'
import Terminal from '../src/core/terminal/terminal'
import { SystemPlayer } from '../app'
import { GhostAssistant } from '../src/core/bot/assistant'
import { ModelRouter } from '../src/core/bot/router'
import { OllamaIntelligence } from '../src/core/bot/ai'
import { GhostCommands } from '../src/core/ghost/ghostCommands'
import { DriverQueue } from '../src/core/ghost/driverQueue'
import { ShellIntegration } from '../src/core/terminal/shellIntegration'
import type { FinishedCommand } from '../src/core/terminal/shellIntegration'

process.env.PATH = ['/opt/homebrew/bin', '/usr/local/bin', process.env.PATH].join(':')

const REPORT_INTERVAL_MS = 3 * 60 * 1000
const QUIET_EXIT_CODES = [0, 130]

const player = new SystemPlayer()
const router = new ModelRouter([new OllamaIntelligence()])
const ghost = new GhostCommands(player, router)
const shell = new ShellIntegration(player.appRoot)
const assistant = new GhostAssistant(router)
const driverQueue = new DriverQueue()
const TITLE_POLL_MS = 700
const terminals = new Map<number, Terminal>()
let activeId: number | undefined

function activeTerminal(): Terminal | undefined {
  return activeId === undefined ? undefined : terminals.get(activeId)
}

function killAll(): void {
  terminals.forEach((terminal) => terminal.kill())
  terminals.clear()
}

ghost.onPrint((text) => {
  const sender = BrowserWindow.getAllWindows()[0]?.webContents
  if (sender && !sender.isDestroyed() && activeId !== undefined) sender.send('terminal:data', activeId, text)
})

ipcMain.on('terminal:start', (event, id: number, cols: number, rows: number) => {
  const sender = event.sender
  const stream = shell.stream()
  const terminal = new Terminal({
    cols, rows, cwd: player.workingDir,
    env: {
      ...(process.env as Record<string, string>),
      ...shell.env(Terminal.defaultShell()),
      PATH: `${ghost.binDir}:${process.env.PATH}`
    }
  })
  terminals.set(id, terminal)
  activeId = id

  terminal.onData((data) => {
    if (sender.isDestroyed()) return
    data = data.replace(GhostCommands.PATTERN, (_match, input: string) => runGhostCommand(input, sender))
    data = stream.process(data, (command) => void onCommandFinished(command, sender))
    sender.send('terminal:data', id, data)
  })

  let title: string | undefined
  const poll = setInterval(() => {
    const name = terminal.processName
    if (!name || name === title || sender.isDestroyed()) return
    title = name
    sender.send('terminal:title', id, name)
  }, TITLE_POLL_MS)

  terminal.onExit(() => {
    clearInterval(poll)
    terminals.delete(id)
    if (activeId === id) activeId = undefined
    if (!sender.isDestroyed()) sender.send('terminal:exit', id)
  })
  terminal.start()
})
ipcMain.on('terminal:write', (_event, id: number, data: string) => terminals.get(id)?.write(data))
ipcMain.on('terminal:resize', (_event, id: number, cols: number, rows: number) => terminals.get(id)?.resize(cols, rows))
ipcMain.on('terminal:focus', (_event, id: number) => {
  if (terminals.has(id)) activeId = id
})
ipcMain.on('terminal:kill', (_event, id: number) => terminals.get(id)?.kill())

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
  const terminal = activeTerminal()
  if (!terminal) return 'No terminal open, nothing ran'
  commands.forEach((command) => terminal.run(command))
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
  await ghost.installer.installOllamaToSystem((line) => status(line))
  await assistant.load()
}

function createWindow(): void {
  const win = new BrowserWindow({
    width: 1400,
    height: 860,
    backgroundColor: '#020604',
    webPreferences: { preload: join(__dirname, '../preload/preload.js') }
  })
  win.on('closed', killAll)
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

// No "Close Window" item so Cmd+W reaches the renderer and closes a tab instead.
function buildMenu(): void {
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

app.whenReady().then(() => {
  buildMenu()
  createWindow()
})
app.on('window-all-closed', () => app.quit())
