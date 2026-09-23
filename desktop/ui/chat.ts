// Chat panel. `reply` is a placeholder until the AI (core/bot/ai.ts) is connected.
const messages = document.getElementById('messages')!
const form = document.getElementById('chat-form') as HTMLFormElement
const input = document.getElementById('chat-input') as HTMLInputElement

async function reply(_text: string): Promise<string> {
  return 'Engine not connected yet. This is a placeholder response.'
}

function addMessage(from: 'user' | 'ghost', text: string): void {
  const message = document.createElement('div')
  message.className = `message ${from}`
  message.textContent = text
  messages.append(message)
  messages.scrollTop = messages.scrollHeight
}

form.addEventListener('submit', async (event) => {
  event.preventDefault()
  const text = input.value.trim()
  if (!text) return
  input.value = ''
  addMessage('user', text)
  addMessage('ghost', await reply(text))
})

addMessage('ghost', "What's new boss?")

// drag the divider to resize the chat panel
const main = document.querySelector('main')!
const divider = document.getElementById('divider')!

divider.addEventListener('pointerdown', (event) => divider.setPointerCapture(event.pointerId))
divider.addEventListener('pointermove', (event) => {
  if (!divider.hasPointerCapture(event.pointerId)) return
  const box = main.getBoundingClientRect()
  const percent = ((event.clientX - box.left) / box.width) * 100
  main.style.setProperty('--chat-width', `${Math.min(70, Math.max(20, percent))}%`)
})
