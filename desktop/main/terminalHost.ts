import { ipcMain } from 'electron'
import type { WebContents } from 'electron'
import Terminal from '../../src/core/terminal/terminal'
import { TerminalSession } from './terminalSession'
import type { TerminalSessionHooks } from './terminalSession'
import type { GhostCommands } from '../../src/core/ghost/ghostCommands'
import type { FinishedCommand, ShellIntegration } from '../../src/core/terminal/shellIntegration'

type CommandFinished = (command: FinishedCommand, sender: WebContents) => void

export class TerminalHost implements TerminalSessionHooks {
  private readonly sessions = new Map<number, TerminalSession>()
  private activeId: number | undefined
  private commandFinishedListener: CommandFinished = () => {}

  constructor(
    private readonly ghost: GhostCommands,
    private readonly shell: ShellIntegration,
    private readonly workingDir: string
  ) {
    this.listen()
  }

  // The terminal the user last clicked into; Ghost prints and runs commands there.
  get active(): TerminalSession | undefined {
    return this.activeId === undefined ? undefined : this.sessions.get(this.activeId)
  }

  onCommandFinished(listener: CommandFinished): void {
    this.commandFinishedListener = listener
  }

  killAll(): void {
    this.sessions.forEach((session) => session.discard())
    this.sessions.clear()
    this.activeId = undefined
  }

  runGhostCommand(input: string, terminal: TerminalSession): string {
    return this.ghost.run(input, terminal)
  }

  commandFinished(command: FinishedCommand, sender: WebContents): void {
    this.commandFinishedListener(command, sender)
  }

  exited(session: TerminalSession): void {
    if (this.sessions.get(session.id) !== session) return
    this.sessions.delete(session.id)
    if (this.activeId === session.id) this.activeId = undefined
  }

  private listen(): void {
    ipcMain.on('terminal:start', (event, id: number, cols: number, rows: number) => this.open(id, cols, rows, event.sender))
    ipcMain.on('terminal:write', (_event, id: number, data: string) => this.sessions.get(id)?.write(data))
    ipcMain.on('terminal:resize', (_event, id: number, cols: number, rows: number) => this.sessions.get(id)?.resize(cols, rows))
    ipcMain.on('terminal:kill', (_event, id: number) => this.sessions.get(id)?.kill())
    ipcMain.on('terminal:focus', (_event, id: number) => {
      if (this.sessions.has(id)) this.activeId = id
    })
  }

  private open(id: number, cols: number, rows: number, sender: WebContents): void {
    this.sessions.get(id)?.discard()
    const shell = Terminal.defaultShell()
    const terminal = new Terminal({ shell, args: this.shell.args(shell), cols, rows, cwd: this.workingDir, env: this.shell.env(shell) })
    const session = new TerminalSession(id, terminal, this.shell.stream(), sender, this)
    this.sessions.set(id, session)
    this.activeId = id
  }
}
