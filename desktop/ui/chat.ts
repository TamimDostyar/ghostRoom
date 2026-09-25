import type { ChatApi } from '../preload'

type Sender = 'user' | 'ghost' | 'terminal'

const GREETING = "What's new boss?"

const chat = (window as unknown as { chat: ChatApi }).chat
const messages = document.getElementById('messages')!
const form = document.getElementById('chat-form') as HTMLFormElement
const input = document.getElementById('chat-input') as HTMLInputElement
const driver = document.getElementById('driver')!
const main = document.querySelector('main')!
const divider = document.getElementById('divider')!
let driverOn = false

function append(element: HTMLElement): void {
  messages.append(element)
  messages.scrollTop = messages.scrollHeight
}

function addMessage(from: Sender, text: string): void {
  const message = document.createElement('div')
  message.className = `message ${from}`
  message.textContent = text
  append(message)
}

function pill(label: string): HTMLButtonElement {
  const button = document.createElement('button')
  button.className = 'pill'
  button.textContent = label
  return button
}

function addConfirm(id: number, commands: string[]): void {
  const box = document.createElement('div')
  box.className = 'message confirm'
  box.textContent = `Run in terminal?\n${commands.map((command) => `$ ${command}`).join('\n')}\n`

  const run = pill('RUN')
  const skip = pill('SKIP')
  const answer = async (yes: boolean) => {
    run.disabled = skip.disabled = true
    const result = await chat.confirm(id, yes)
    run.remove()
    skip.replaceWith(result)
  }
  run.addEventListener('click', () => answer(true))
  skip.addEventListener('click', () => answer(false))

  box.append(run, skip)
  append(box)
}

form.addEventListener('submit', async (event) => {
  event.preventDefault()
  const text = input.value.trim()
  if (!text) return
  input.value = ''
  addMessage('user', text)
  const answer = await chat.send(text)
  addMessage('ghost', answer.text)
  if (answer.confirm) addConfirm(answer.confirm.id, answer.confirm.commands)
})

chat.onLoad((history) => {
  messages.replaceChildren()
  if (history.length === 0) addMessage('ghost', GREETING)
  for (const message of history) addMessage(message.from, message.text)
})

chat.onMessage((message) => addMessage(message.from, message.text))

driver.addEventListener('click', () => chat.setDriver(!driverOn))
chat.onDriver((on) => {
  driverOn = on
  driver.textContent = on ? 'DRIVER ON' : 'DRIVER OFF'
  driver.classList.toggle('online', on)
})

divider.addEventListener('pointerdown', (event) => divider.setPointerCapture(event.pointerId))
divider.addEventListener('pointermove', (event) => {
  if (!divider.hasPointerCapture(event.pointerId)) return
  const box = main.getBoundingClientRect()
  const percent = ((event.clientX - box.left) / box.width) * 100
  main.style.setProperty('--chat-width', `${Math.min(70, Math.max(20, percent))}%`)
})

addMessage('ghost', GREETING)
