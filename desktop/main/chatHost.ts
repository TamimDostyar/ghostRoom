import { ipcMain } from 'electron'
import type { WebContents } from 'electron'
import { DriverQueue } from '../../src/core/ghost/driverQueue'
import type { GhostAssistant } from '../../src/core/bot/assistant'
import type { GhostCommands } from '../../src/core/ghost/ghostCommands'
import type { FinishedCommand } from '../../src/core/terminal/shellIntegration'
import type { TerminalHost } from './terminalHost'

interface ChatReply {
  text: string
  confirm?: { id: number, commands: string[] }
}

// Answers the chat:* channels: user messages, driver mode, and approving commands Ghost wants to run.
export class ChatHost {
  // Success and Ctrl+C are not worth an explanation.
  private static readonly QUIET_EXIT_CODES = [0, 130]

  private readonly driverQueue = new DriverQueue()

  constructor(
    private readonly ghost: GhostCommands,
    private readonly assistant: GhostAssistant,
    private readonly terminals: TerminalHost
  ) {
    this.listen()
  }

  // Logs the command in the chat and, if it failed, asks Ghost to explain why.
  async explainCommand(command: FinishedCommand, sender: WebContents): Promise<void> {
    if (command.command.trim().startsWith('ghost')) return
    const session = this.ghost.current
    const line = `$ ${command.command}${command.exitCode ? `  (exit ${command.exitCode})` : ''}`
    this.ghost.record('terminal', line, session)
    this.ghost.reportStore.record(session.id, command)
    ChatHost.send(sender, { from: 'terminal', text: line })

    if (ChatHost.QUIET_EXIT_CODES.includes(command.exitCode)) return
    const reply = await this.assistant.explainFailure(command)
    this.ghost.record('ghost', reply, session)
    if (this.ghost.current === session) ChatHost.send(sender, { from: 'ghost', text: reply })
  }

  private listen(): void {
    ipcMain.on('chat:driver', (event, on: boolean) => this.setDriver(on, event.sender))
    ipcMain.handle('chat:send', (_event, text: string) => this.reply(text))
    ipcMain.handle('chat:confirm', (_event, id: number, run: boolean) => this.confirm(id, run))
  }

  private setDriver(on: boolean, sender: WebContents): void {
    this.ghost.driver = on
    sender.send('chat:driver', this.ghost.driver)
  }

  private async reply(text: string): Promise<ChatReply> {
    const session = this.ghost.current
    this.ghost.record('user', text, session)
    const reply = await this.assistant.chat({
      session,
      driver: this.ghost.driver,
      reports: this.ghost.reportStore.list(session.id),
      recentCommands: this.ghost.reportStore.recentCommands(session.id)
    })
    this.ghost.record('ghost', reply, session)
    return { text: reply, confirm: this.ghost.driver ? this.driverQueue.queue(reply) : undefined }
  }

  private confirm(id: number, run: boolean): string {
    const commands = this.driverQueue.take(id)
    if (!commands) return 'Already answered'
    if (!run) return 'Skipped'
    if (!this.ghost.driver) return 'Driver mode is off, nothing ran'
    const terminal = this.terminals.active
    if (!terminal) return 'No terminal open, nothing ran'
    commands.forEach((command) => terminal.run(command))
    return 'Ran'
  }

  private static send(sender: WebContents, message: { from: 'terminal' | 'ghost', text: string }): void {
    if (!sender.isDestroyed()) sender.send('chat:message', message)
  }
}
