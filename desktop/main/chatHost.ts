import { ipcMain } from 'electron'
import type { WebContents } from 'electron'
import { DriverQueue } from '../../src/core/ghost/driverQueue'
import type { GhostAssistant } from '../../src/core/bot/assistant'
import type { Conversation } from '../../src/core/session/conversation'
import type { ReportStore } from '../../src/core/report/report'
import type { FinishedCommand } from '../../src/core/terminal/shellIntegration'
import type { TerminalHost } from './terminalHost'

interface ChatReply {
  text: string
  confirm?: { id: number, commands: string[] }
}

export class ChatHost {
  // Success and Ctrl+C are not worth an explanation.
  private static readonly QUIET_EXIT_CODES = [0, 130]

  private readonly driverQueue = new DriverQueue()

  constructor(
    private readonly conversation: Conversation,
    private readonly reports: ReportStore,
    private readonly assistant: GhostAssistant,
    private readonly terminals: TerminalHost
  ) {
    this.listen()
  }

  async explainCommand(command: FinishedCommand, sender: WebContents): Promise<void> {
    if (command.command.trim().startsWith('ghost')) return
    const session = this.conversation.current
    const line = `$ ${command.command}${command.exitCode ? `  (exit ${command.exitCode})` : ''}`
    this.conversation.record('terminal', line, session)
    this.reports.record(session.id, command)
    ChatHost.send(sender, { from: 'terminal', text: line })

    if (ChatHost.QUIET_EXIT_CODES.includes(command.exitCode)) return
    const reply = await this.assistant.explainFailure(command)
    this.conversation.record('ghost', reply, session)
    if (this.conversation.current === session) ChatHost.send(sender, { from: 'ghost', text: reply })
  }

  private listen(): void {
    ipcMain.on('chat:driver', (_event, on: boolean) => this.conversation.setDriver(on))
    ipcMain.handle('chat:send', (_event, text: string) => this.reply(text))
    ipcMain.handle('chat:confirm', (_event, id: number, run: boolean) => this.confirm(id, run))
  }

  private async reply(text: string): Promise<ChatReply> {
    const session = this.conversation.current
    this.conversation.record('user', text, session)
    const reply = await this.assistant.chat({
      session,
      driver: this.conversation.driver,
      reports: this.reports.list(session.id),
      recentCommands: this.reports.recentCommands(session.id)
    })
    this.conversation.record('ghost', reply, session)
    return { text: reply, confirm: this.conversation.driver ? this.driverQueue.queue(reply) : undefined }
  }

  private confirm(id: number, run: boolean): string {
    const commands = this.driverQueue.take(id)
    if (!commands) return 'Already answered'
    if (!run) return 'Skipped'
    if (!this.conversation.driver) return 'Driver mode is off, nothing ran'
    const terminal = this.terminals.active
    if (!terminal) return 'No terminal open, nothing ran'
    commands.forEach((command) => terminal.run(command))
    return 'Ran'
  }

  private static send(sender: WebContents, message: { from: 'terminal' | 'ghost', text: string }): void {
    if (!sender.isDestroyed()) sender.send('chat:message', message)
  }
}
