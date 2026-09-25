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
const status = document.getElementById('status')!
const BAR_WIDTH = 20
let driverOn = false
let statusTimer: ReturnType<typeof setInterval> | undefined

function append(element: HTMLElement): void {
  messages.append(element)
  messages.scrollTop = messages.scrollHeight
}

function addMessage(from: Sender, text: string): void {
  const message = document.createElement('div')
  message.className = `message ${from}`
  if (from === 'ghost') renderRich(message, text)
  else message.textContent = text
  append(message)
}


function renderRich(container: HTMLElement, text: string): void {
  const fence = /```([^\n`]*)\n?([\s\S]*?)```/g
  let last = 0
  let match: RegExpExecArray | null
  while ((match = fence.exec(text))) {
    renderText(container, text.slice(last, match.index))
    container.appendChild(codeBlock(match[2].replace(/\n$/, ''), match[1].trim()))
    last = fence.lastIndex
  }
  renderText(container, text.slice(last))
}

function renderText(container: HTMLElement, text: string): void {
  const lines = text.split('\n')
  let i = 0
  while (i < lines.length) {
    const line = lines[i]
    if (line.trim() === '') { i++; continue }

    if (/^\s*\$ /.test(line)) {
      const commands: string[] = []
      while (i < lines.length && /^\s*\$ /.test(lines[i])) commands.push(lines[i++].replace(/^\s*\$ /, ''))
      container.appendChild(codeBlock(commands.join('\n'), 'shell'))
      continue
    }

    if (/^\s*[-*] /.test(line)) {
      const list = document.createElement('ul')
      while (i < lines.length && /^\s*[-*] /.test(lines[i])) {
        const item = document.createElement('li')
        appendInline(item, lines[i++].replace(/^\s*[-*] /, ''))
        list.appendChild(item)
      }
      container.appendChild(list)
      continue
    }

    const paragraph = document.createElement('p')
    appendInline(paragraph, line)
    container.appendChild(paragraph)
    i++
  }
}

function appendInline(parent: Node, text: string): void {
  const token = /(`[^`]+`|\*\*[^*]+\*\*)/g
  let last = 0
  let match: RegExpExecArray | null
  while ((match = token.exec(text))) {
    if (match.index > last) parent.appendChild(document.createTextNode(text.slice(last, match.index)))
    const raw = match[0]
    if (raw.startsWith('`')) {
      const code = document.createElement('code')
      code.textContent = raw.slice(1, -1)
      parent.appendChild(code)
    } else {
      const strong = document.createElement('strong')
      strong.textContent = raw.slice(2, -2)
      parent.appendChild(strong)
    }
    last = token.lastIndex
  }
  if (last < text.length) parent.appendChild(document.createTextNode(text.slice(last)))
}

function codeBlock(code: string, language: string): HTMLElement {
  const box = document.createElement('div')
  box.className = 'code-block'

  const head = document.createElement('div')
  head.className = 'code-head'
  const label = document.createElement('span')
  label.textContent = language || 'shell'
  const copy = document.createElement('button')
  copy.className = 'copy-btn'
  copy.textContent = 'Copy'
  copy.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(code)
      copy.textContent = 'Copied'
    } catch {
      copy.textContent = 'Failed'
    }
    setTimeout(() => (copy.textContent = 'Copy'), 1200)
  })
  head.append(label, copy)

  const pre = document.createElement('pre')
  const codeEl = document.createElement('code')
  codeEl.textContent = code
  pre.appendChild(codeEl)

  box.append(head, pre)
  return box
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

function bar(progress: number): string {
  const filled = Math.round((progress / 100) * BAR_WIDTH)
  return `[${'|'.repeat(filled)}${'·'.repeat(BAR_WIDTH - filled)}]`
}

chat.onStatus((current) => {
  clearInterval(statusTimer)
  status.hidden = !current
  if (!current) return
  if (current.progress !== undefined) {
    status.textContent = `${current.label} ${bar(current.progress)} ${current.progress}%`
    return
  }
  let tick = 0
  const render = () => (status.textContent = `${current.label} ${bar((tick++ % (BAR_WIDTH + 1)) * (100 / BAR_WIDTH))}`)
  render()
  statusTimer = setInterval(render, 150)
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
