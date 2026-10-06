import type { WebContents } from 'electron'
import type Terminal from '../../src/core/terminal/terminal'
import { ShellIntegration } from '../../src/core/terminal/shellIntegration'
import type { FinishedCommand, ShellStream } from '../../src/core/terminal/shellIntegration'

export interface TerminalSessionHooks {
  runGhostCommand(input: string, terminal: TerminalSession): string
  commandFinished(command: FinishedCommand, sender: WebContents): void
  exited(session: TerminalSession): void
}

export class TerminalSession {
  private static readonly TITLE_POLL_MS = 700

  private readonly titlePoll: ReturnType<typeof setInterval>
  private title: string | undefined
  // Set when the page that owned this terminal is gone, so a late exit or output can't reach a new page's tab with the same id.
  private discarded = false

  constructor(
    readonly id: number,
    private readonly terminal: Terminal,
    private readonly stream: ShellStream,
    private readonly sender: WebContents,
    private readonly hooks: TerminalSessionHooks
  ) {
    terminal.onData((data) => this.forwardOutput(data))
    terminal.onExit(() => this.handleExit())
    this.titlePoll = setInterval(() => this.publishTitle(), TerminalSession.TITLE_POLL_MS)
    terminal.start()
  }

  write(data: string): void {
    this.terminal.write(data)
  }

  resize(cols: number, rows: number): void {
    this.terminal.resize(cols, rows)
  }

  run(command: string): void {
    this.terminal.run(command)
  }

  kill(): void {
    this.terminal.kill()
  }

  discard(): void {
    this.discarded = true
    clearInterval(this.titlePoll)
    this.terminal.kill()
  }

  print(text: string): void {
    this.send('terminal:data', this.id, text)
  }

  private forwardOutput(data: string): void {
    if (this.discarded || this.sender.isDestroyed()) return
    const withGhostReplies = data.replace(ShellIntegration.GHOST_COMMAND, (_match, input: string) =>
      this.hooks.runGhostCommand(input, this)
    )
    const visible = this.stream.process(withGhostReplies, (command) => this.hooks.commandFinished(command, this.sender))
    this.print(visible)
  }

  // Lets the tab show "vim", "ssh" and so on instead of just "zsh".
  private publishTitle(): void {
    const name = this.terminal.processName
    if (!name || name === this.title) return
    this.title = name
    this.send('terminal:title', this.id, name)
  }

  private handleExit(): void {
    clearInterval(this.titlePoll)
    this.hooks.exited(this)
    this.send('terminal:exit', this.id)
  }

  private send(channel: string, ...args: unknown[]): void {
    if (!this.discarded && !this.sender.isDestroyed()) this.sender.send(channel, ...args)
  }
}
