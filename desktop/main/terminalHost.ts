import { ipcMain } from 'electron'
import type { WebContents } from 'electron'
import Terminal from '../../src/core/terminal/terminal'
import { TerminalSession } from './terminalSession'
import type { TerminalSessionHooks } from './terminalSession'
import type { GhostCommands } from '../../src/core/ghost/ghostCommands'
import type { FinishedCommand, ShellIntegration } from '../../src/core/terminal/shellIntegration'

type CommandFinished = (command: FinishedCommand, sender: WebContents) => void

// Owns every open shell. The renderer picks the id for each tab and talks to it over the terminal:* channels.
// The "active" terminal is the one the user last clicked into; Ghost prints and runs commands there.
export class TerminalHost implements TerminalSessionHooks {
  private readonly sessions = new Map<number, TerminalSession>()
  private activeId: number | undefined

  constructor(
    private readonly ghost: GhostCommands,
    private readonly shell: ShellIntegration,
    private readonly workingDir: string,
    private readonly commandFinished: CommandFinished
  ) {
    ghost.onPrint((text) => this.active?.print(text))
    this.listen()
  }

  get active(): TerminalSession | undefined {
    return this.activeId === undefined ? undefined : this.sessions.get(this.activeId)
  }

  killAll(): void {
    this.sessions.forEach((session) => session.kill())
    this.sessions.clear()
  }

  runGhostCommand(input: string, sender: WebContents): string {
    const sessionBefore = this.ghost.current
    const driverBefore = this.ghost.driver
    const output = this.ghost.run(input)
    if (this.ghost.current !== sessionBefore) sender.send('chat:load', this.ghost.current.messages)
    if (this.ghost.driver !== driverBefore) sender.send('chat:driver', this.ghost.driver)
    return output
  }

  onCommandFinished(command: FinishedCommand, sender: WebContents): void {
    this.commandFinished(command, sender)
  }

  onExit(session: TerminalSession): void {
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
    const terminal = new Terminal({ cols, rows, cwd: this.workingDir, env: this.shellEnv() })
    const session = new TerminalSession(id, terminal, this.shell.stream(), sender, this)
    this.sessions.set(id, session)
    this.activeId = id
  }

  // The user's environment plus the zsh hooks, with the `ghost` script on PATH.
  private shellEnv(): Record<string, string> {
    return {
      ...(process.env as Record<string, string>),
      ...this.shell.env(Terminal.defaultShell()),
      PATH: `${this.ghost.binDir}:${process.env.PATH}`
    }
  }
}
