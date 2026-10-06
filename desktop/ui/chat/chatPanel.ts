import { Bridge } from '../bridge'
import { MessageFormatter } from './messageFormatter'
import type { ChatMessage, ChatStatus } from '../../preload'
import type { StatusBar } from '../statusBar'

export class ChatPanel {
  private static readonly GREETING = "What's new boss?"
  private static readonly BAR_WIDTH = 20
  private static readonly BAR_FRAME_MS = 150
  private static readonly DANCE = ['\\(^o^)/', '_(^o^)_', '/(^o^)\\', '_(^o^)_']

  private readonly messages = document.getElementById('messages')!
  private readonly form = document.getElementById('chat-form') as HTMLFormElement
  private readonly input = document.getElementById('chat-input') as HTMLInputElement
  private readonly sendButton = document.getElementById('chat-send') as HTMLButtonElement
  private readonly driverButton = document.getElementById('driver')!
  private readonly status = document.getElementById('status')!
  private readonly formatter = new MessageFormatter()
  private driverOn = false
  private waiting = false
  private statusTimer: ReturnType<typeof setInterval> | undefined
  private readonly statuses = new Map<string, string>()

  constructor(private readonly statusBar: StatusBar) {
    this.form.addEventListener('submit', (event) => {
      event.preventDefault()
      void this.submit()
    })
    this.driverButton.addEventListener('click', () => Bridge.chat.setDriver(!this.driverOn))

    Bridge.chat.onLoad((history) => this.loadHistory(history))
    Bridge.chat.onMessage((message) => this.addMessage(message))
    Bridge.chat.onStatus((status) => this.updateStatus(status))
    Bridge.chat.onDriver((on) => this.showDriver(on))

    void this.restore()
  }

  private async restore(): Promise<void> {
    const { messages, driver } = await Bridge.chat.hello()
    this.loadHistory(messages)
    this.showDriver(driver)
  }

  private async submit(): Promise<void> {
    const text = this.input.value.trim()
    if (!text || this.waiting) return
    this.input.value = ''
    this.addMessage({ from: 'user', text })
    this.setWaiting(true)
    try {
      const reply = await Bridge.chat.send(text)
      this.addMessage({ from: 'ghost', text: reply.text })
      if (reply.confirm) this.addConfirm(reply.confirm.id, reply.confirm.commands)
    } catch (error) {
      this.addMessage({ from: 'ghost', text: `Ghost could not answer: ${(error as Error).message}` })
    } finally {
      this.setWaiting(false)
    }
  }

  private setWaiting(waiting: boolean): void {
    this.waiting = waiting
    this.sendButton.disabled = waiting
  }

  private loadHistory(history: ChatMessage[]): void {
    this.messages.replaceChildren()
    if (history.length === 0) this.addMessage({ from: 'ghost', text: ChatPanel.GREETING })
    history.forEach((message) => this.addMessage(message))
  }

  private addMessage({ from, text, explainId }: ChatMessage): void {
    const message = document.createElement('div')
    message.className = `message ${from}`
    if (from === 'ghost') {
      this.formatter.render(message, text)
    } else {
      message.textContent = text
    }
    if (explainId !== undefined) message.append(this.explainButton(explainId))
    this.append(message)
  }

  private explainButton(id: number): HTMLButtonElement {
    const button = ChatPanel.pill('EXPLAIN')
    button.classList.add('explain')
    button.addEventListener('click', async () => {
      button.disabled = true
      const reply = await Bridge.chat.explain(id)
      button.remove()
      this.addMessage({ from: 'ghost', text: reply })
    })
    return button
  }

  private addConfirm(id: number, commands: string[]): void {
    const box = document.createElement('div')
    box.className = 'message confirm'
    box.textContent = `Run in terminal?\n${commands.map((command) => `$ ${command}`).join('\n')}\n`

    const run = ChatPanel.pill('RUN')
    const skip = ChatPanel.pill('SKIP')
    const answer = async (yes: boolean) => {
      run.disabled = skip.disabled = true
      const result = await Bridge.chat.confirm(id, yes)
      run.remove()
      skip.replaceWith(result)
    }
    run.addEventListener('click', () => answer(true))
    skip.addEventListener('click', () => answer(false))

    box.append(run, skip)
    this.append(box)
  }

  private updateStatus({ id, label }: ChatStatus): void {
    this.statuses.delete(id)
    if (label) this.statuses.set(id, label)
    this.showStatus([...this.statuses.values()].pop())
  }

  private showStatus(label: string | undefined): void {
    clearInterval(this.statusTimer)
    this.status.hidden = !label
    if (!label) return
    let frame = 0
    const render = () => {
      const dancer = ChatPanel.DANCE[Math.floor(frame / 2) % ChatPanel.DANCE.length]
      const filled = frame++ % (ChatPanel.BAR_WIDTH + 1)
      this.status.textContent = `${dancer} ${label} [${'|'.repeat(filled)}${'·'.repeat(ChatPanel.BAR_WIDTH - filled)}]`
    }
    render()
    this.statusTimer = setInterval(render, ChatPanel.BAR_FRAME_MS)
  }

  private showDriver(on: boolean): void {
    this.driverOn = on
    this.driverButton.textContent = on ? 'DRIVER ON' : 'DRIVER OFF'
    this.driverButton.classList.toggle('online', on)
    this.statusBar.setDriver(on)
  }

  private append(element: HTMLElement): void {
    this.messages.append(element)
    this.messages.scrollTop = this.messages.scrollHeight
  }

  private static pill(label: string): HTMLButtonElement {
    const button = document.createElement('button')
    button.className = 'pill'
    button.textContent = label
    return button
  }
}
