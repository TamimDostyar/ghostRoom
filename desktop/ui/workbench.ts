import { Terminal } from '@xterm/xterm'
import { FitAddon } from '@xterm/addon-fit'
import '@xterm/xterm/css/xterm.css'
import type { TerminalApi } from '../preload'
import { banner } from './banner'

type GroupKind = 'editor' | 'panel'

const shell = (window as unknown as { terminal: TerminalApi }).terminal
const isMac = shell.platform === 'darwin'
const MOD = isMac ? '⌘' : 'Ctrl+Shift+'

const THEME = {
  background: '#020604',
  foreground: '#9fffc9',
  cursor: '#00ff9c',
  cursorAccent: '#020604',
  selectionBackground: '#00ff9c40',
  black: '#06120b',
  red: '#ff5f6d',
  green: '#00ff9c',
  yellow: '#d7ff5f',
  blue: '#3de8a0',
  magenta: '#8affc1',
  cyan: '#5fffd7',
  white: '#b8f5d2',
  brightBlack: '#3f6b52',
  brightRed: '#ff8a94',
  brightGreen: '#6dffbd',
  brightYellow: '#e8ff9a',
  brightBlue: '#7bf5c1',
  brightMagenta: '#b8ffd9',
  brightCyan: '#9dffe6',
  brightWhite: '#eafff3'
}

const editorsEl = document.getElementById('editors')!
const panelEl = document.getElementById('panel')!
const workbench = document.getElementById('workbench')!
const app = document.getElementById('app')!
const chatSash = document.getElementById('chat-sash')!
const panelSash = document.getElementById('panel-sash')!
const shellStatus = document.getElementById('shell-status')!
const activeTitle = document.getElementById('active-title')!
const termCount = document.getElementById('term-count')!

const views = new Map<number, TermView>()
let nextId = 1
let showBanner = true
const INTRO_LIMIT = 8000
// zsh's PROMPT_SP marker pads to the old width, so replaying it at a new width leaves a stray "%" line.
const PROMPT_SP = /(\x1b\[[0-9;]*m)*[%#](\x1b\[[0-9;]*m)* +\r \r/g

function icon(path: string): string {
  return `<svg viewBox="0 0 24 24">${path}</svg>`
}

const ICONS = {
  plus: icon('<path d="M12 5v14M5 12h14" />'),
  close: icon('<path d="M6 6l12 12M18 6L6 18" />'),
  split: icon('<rect x="3" y="4" width="18" height="16" rx="1" /><path d="M12 4v16" />'),
  trash: icon('<path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13" />'),
  hide: icon('<path d="M6 9l6 6 6-6" />')
}

function actionButton(svg: string, title: string, run: () => void): HTMLButtonElement {
  const button = document.createElement('button')
  button.className = 'tab-action'
  button.title = title
  button.innerHTML = svg
  button.addEventListener('click', (event) => {
    event.stopPropagation()
    run()
  })
  return button
}

class TermView {
  readonly id = nextId++
  readonly element = document.createElement('div')
  readonly tab = document.createElement('div')
  group: Group | null = null
  private readonly label = document.createElement('span')
  private readonly xterm: Terminal
  private readonly fit = new FitAddon()
  private started = false
  // Shell output since the banner, kept until the first command so the banner can be redrawn at a new width.
  private intro: string | null = null

  constructor() {
    this.element.className = 'term'
    this.xterm = new Terminal({
      fontFamily: 'Menlo, "DejaVu Sans Mono", monospace',
      fontSize: 13,
      cursorBlink: true,
      theme: THEME
    })
    this.xterm.loadAddon(this.fit)
    this.xterm.onData((data) => {
      if (data.includes('\r')) this.intro = null
      shell.write(this.id, data)
    })
    this.xterm.onResize(({ cols, rows }) => {
      shell.resize(this.id, cols, rows)
      this.redrawBanner()
    })
    this.element.addEventListener('focusin', () => setFocused(this))
    new ResizeObserver(() => this.refit()).observe(this.element)

    this.tab.className = 'tab'
    this.tab.draggable = true
    this.label.textContent = 'shell'
    const close = actionButton(ICONS.close, `Close (${MOD}W)`, () => closeView(this))
    close.classList.add('tab-close')
    this.tab.append(this.label, close)
    this.tab.addEventListener('mousedown', (event) => {
      if (event.button === 1) event.preventDefault()
    })
    this.tab.addEventListener('mouseup', (event) => {
      if (event.button === 1) closeView(this)
    })
    this.tab.addEventListener('click', () => {
      this.group?.activate(this)
      this.focus()
    })
    this.tab.addEventListener('dragstart', (event) => {
      dragged = this
      event.dataTransfer?.setData('text/plain', String(this.id))
      this.tab.classList.add('dragging')
    })
    this.tab.addEventListener('dragend', () => {
      dragged = null
      this.tab.classList.remove('dragging')
      document.querySelectorAll('.drop-target').forEach((el) => el.classList.remove('drop-target'))
    })
    views.set(this.id, this)
  }

  get title(): string {
    return this.label.textContent ?? ''
  }

  set title(value: string) {
    this.label.textContent = value
    this.tab.title = value
    if (focused === this) activeTitle.textContent = value
  }

  mount(): void {
    if (this.started) return
    this.started = true
    this.xterm.open(this.element)
    this.refit()
    if (showBanner) {
      showBanner = false
      this.intro = ''
      this.xterm.write(banner(this.xterm.cols))
    }
    shell.start(this.id, this.xterm.cols, this.xterm.rows)
    updateCounts()
  }

  refit(): void {
    if (this.started && this.element.offsetParent !== null) this.fit.fit()
  }

  write(data: string): void {
    if (this.intro !== null) {
      this.intro += data
      if (this.intro.length > INTRO_LIMIT) this.intro = null
    }
    this.xterm.write(data)
  }

  private redrawBanner(): void {
    if (this.intro === null) return
    this.xterm.reset()
    this.xterm.write(banner(this.xterm.cols) + this.intro.replace(PROMPT_SP, ''))
  }

  focus(): void {
    this.xterm.focus()
  }

  clear(): void {
    this.intro = null
    this.xterm.clear()
  }

  copySelection(): void {
    const text = this.xterm.getSelection()
    if (text) void navigator.clipboard.writeText(text)
  }

  paste(text: string): void {
    this.xterm.paste(text)
  }

  dispose(): void {
    views.delete(this.id)
    this.xterm.dispose()
    this.element.remove()
    this.tab.remove()
  }
}

class Group {
  readonly element = document.createElement('section')
  readonly views: TermView[] = []
  active: TermView | null = null
  weight = 1
  private readonly strip = document.createElement('div')
  private readonly tabs = document.createElement('div')
  private readonly body = document.createElement('div')

  constructor(readonly kind: GroupKind) {
    this.element.className = `group ${kind}`
    this.strip.className = 'strip'
    this.tabs.className = 'tabs'
    this.body.className = 'group-body'
    this.body.dataset.empty = `${MOD}T  new window\n${MOD}\\  split right\n${MOD}J  toggle terminal panel`

    const actions = document.createElement('div')
    actions.className = 'strip-actions'
    if (kind === 'editor') {
      actions.append(
        actionButton(ICONS.plus, `New window (${MOD}T)`, () => openView(this)),
        actionButton(ICONS.split, `Split right (${MOD}\\)`, () => splitRight(this)),
        actionButton(ICONS.close, 'Close group', () => closeGroup(this))
      )
    } else {
      const title = document.createElement('span')
      title.className = 'strip-title'
      title.textContent = 'TERMINAL'
      this.strip.append(title)
      actions.append(
        actionButton(ICONS.plus, 'New terminal (Ctrl+Shift+`)', () => openView(this)),
        actionButton(ICONS.trash, 'Kill terminal', () => this.active && closeView(this.active)),
        actionButton(ICONS.hide, `Hide panel (${MOD}J)`, () => setPanelVisible(false))
      )
    }
    this.strip.append(this.tabs, actions)
    this.element.append(this.strip, this.body)
    this.element.addEventListener('mousedown', () => (focusedGroup = this))

    for (const target of [this.strip, this.body]) {
      target.addEventListener('dragover', (event) => {
        if (!dragged) return
        event.preventDefault()
        this.element.classList.add('drop-target')
      })
      target.addEventListener('dragleave', () => this.element.classList.remove('drop-target'))
      target.addEventListener('drop', (event) => {
        event.preventDefault()
        this.element.classList.remove('drop-target')
        if (dragged) moveView(dragged, this)
      })
    }
    this.updateEmpty()
  }

  add(view: TermView): void {
    view.group = this
    this.views.push(view)
    this.tabs.append(view.tab)
    this.body.append(view.element)
    this.activate(view)
    view.mount()
  }

  remove(view: TermView): void {
    const index = this.views.indexOf(view)
    if (index === -1) return
    this.views.splice(index, 1)
    view.group = null
    if (this.active === view) {
      this.active = null
      const next = this.views[Math.min(index, this.views.length - 1)]
      if (next) this.activate(next)
    }
    this.updateEmpty()
  }

  activate(view: TermView): void {
    this.active = view
    for (const each of this.views) {
      const on = each === view
      each.element.classList.toggle('active', on)
      each.tab.classList.toggle('active', on)
    }
    this.updateEmpty()
    requestAnimationFrame(() => view.refit())
  }

  cycle(step: number): void {
    if (!this.active || this.views.length < 2) return
    const index = (this.views.indexOf(this.active) + step + this.views.length) % this.views.length
    this.activate(this.views[index])
    this.views[index].focus()
  }

  private updateEmpty(): void {
    this.element.classList.toggle('empty', this.views.length === 0)
  }
}

let editorGroups: Group[] = []
const panel = new Group('panel')
panelEl.append(panel.element)
let focusedGroup: Group
let focused: TermView | null = null
let dragged: TermView | null = null

function setFocused(view: TermView): void {
  focused = view
  if (view.group) focusedGroup = view.group
  shell.focus(view.id)
  activeTitle.textContent = view.title
  document.querySelectorAll('.group.focused').forEach((el) => el.classList.remove('focused'))
  view.group?.element.classList.add('focused')
}

function updateCounts(): void {
  const count = views.size
  termCount.textContent = `${count} terminal${count === 1 ? '' : 's'}`
  shellStatus.textContent = count ? '● SHELL ONLINE' : '● SHELL OFFLINE'
  shellStatus.classList.toggle('online', count > 0)
}

function renderEditors(): void {
  editorsEl.replaceChildren()
  editorGroups.forEach((group, index) => {
    if (index > 0) editorsEl.append(groupSash(editorGroups[index - 1], group))
    group.element.style.flex = `${group.weight} 1 0`
    editorsEl.append(group.element)
  })
}

function groupSash(left: Group, right: Group): HTMLElement {
  const sash = document.createElement('div')
  sash.className = 'sash vertical'
  dragSash(sash, (event) => {
    const a = left.element.getBoundingClientRect()
    const b = right.element.getBoundingClientRect()
    const total = a.width + b.width
    const leftPx = Math.min(total - 160, Math.max(160, event.clientX - a.left))
    const weight = left.weight + right.weight
    left.weight = (weight * leftPx) / total
    right.weight = weight - left.weight
    left.element.style.flex = `${left.weight} 1 0`
    right.element.style.flex = `${right.weight} 1 0`
  })
  return sash
}

function dragSash(sash: HTMLElement, onMove: (event: PointerEvent) => void): void {
  sash.addEventListener('pointerdown', (event) => {
    sash.setPointerCapture(event.pointerId)
    sash.classList.add('dragging')
  })
  sash.addEventListener('pointermove', (event) => {
    if (sash.hasPointerCapture(event.pointerId)) onMove(event)
  })
  sash.addEventListener('pointerup', () => sash.classList.remove('dragging'))
}

function addEditorGroup(after?: Group): Group {
  const group = new Group('editor')
  const index = after ? editorGroups.indexOf(after) + 1 : editorGroups.length
  editorGroups.splice(index, 0, group)
  renderEditors()
  return group
}

function openView(group: Group): TermView {
  if (group.kind === 'panel') workbench.classList.remove('panel-hidden')
  const view = new TermView()
  group.add(view)
  if (group.kind === 'panel') setPanelVisible(true)
  view.focus()
  return view
}

function splitRight(group: Group = focusedGroup): void {
  const target = group.kind === 'editor' ? group : editorGroups[editorGroups.length - 1]
  openView(addEditorGroup(target))
}

function moveView(view: TermView, target: Group): void {
  const source = view.group
  if (!source || source === target) return
  source.remove(view)
  target.add(view)
  if (target.kind === 'panel') setPanelVisible(true)
  afterRemoval(source)
  view.focus()
}

function closeView(view: TermView): void {
  shell.kill(view.id)
  removeView(view)
}

function removeView(view: TermView): void {
  const group = view.group
  group?.remove(view)
  view.dispose()
  if (focused === view) focused = null
  updateCounts()
  if (group) afterRemoval(group)
}

function afterRemoval(group: Group): void {
  if (group.views.length === 0) {
    if (group.kind === 'panel') setPanelVisible(false)
    else if (editorGroups.length > 1) dropGroup(group)
  }
  const next = group.active ?? focusedGroup?.active ?? editorGroups.find((each) => each.active)?.active
  if (next) {
    next.focus()
  } else {
    activeTitle.textContent = ''
  }
}

function dropGroup(group: Group): void {
  editorGroups = editorGroups.filter((each) => each !== group)
  if (focusedGroup === group) focusedGroup = editorGroups[0]
  renderEditors()
}

function closeGroup(group: Group): void {
  for (const view of [...group.views]) {
    shell.kill(view.id)
    group.remove(view)
    view.dispose()
  }
  updateCounts()
  if (editorGroups.length > 1) dropGroup(group)
  editorGroups[0].active?.focus()
}

function setPanelVisible(visible: boolean): void {
  workbench.classList.toggle('panel-hidden', !visible)
  setActive('toggle-panel', visible)
  if (visible) requestAnimationFrame(() => panel.active?.refit())
  else if (focused?.group === panel) editorGroups[0].active?.focus()
}

function togglePanel(): void {
  const visible = workbench.classList.contains('panel-hidden')
  if (visible && panel.views.length === 0) return void openView(panel)
  setPanelVisible(visible)
  if (visible) panel.active?.focus()
}

function toggleChat(): void {
  const hidden = app.classList.toggle('chat-hidden')
  setActive('toggle-chat', !hidden)
  savePrefs()
}

function setActive(action: string, on: boolean): void {
  document.querySelector(`.act[data-action="${action}"]`)?.classList.toggle('active', on)
}

dragSash(chatSash, (event) => {
  const left = app.getBoundingClientRect().left + (document.getElementById('activity')!.offsetWidth)
  const width = Math.min(520, Math.max(200, event.clientX - left))
  app.style.setProperty('--chat-width', `${width}px`)
  savePrefs()
})

dragSash(panelSash, (event) => {
  const box = workbench.getBoundingClientRect()
  const height = Math.min(box.height - 120, Math.max(80, box.bottom - event.clientY))
  workbench.style.setProperty('--panel-height', `${height}px`)
  savePrefs()
})

const PREFS_KEY = 'ghostroom.layout'

function savePrefs(): void {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify({
      chatWidth: app.style.getPropertyValue('--chat-width'),
      panelHeight: workbench.style.getPropertyValue('--panel-height'),
      chatHidden: app.classList.contains('chat-hidden')
    }))
  } catch {}
}

function loadPrefs(): void {
  try {
    const prefs = JSON.parse(localStorage.getItem(PREFS_KEY) ?? '{}')
    if (prefs.chatWidth) app.style.setProperty('--chat-width', prefs.chatWidth)
    if (prefs.panelHeight) workbench.style.setProperty('--panel-height', prefs.panelHeight)
    if (prefs.chatHidden) {
      app.classList.add('chat-hidden')
      setActive('toggle-chat', false)
    }
  } catch {}
}

document.getElementById('activity')!.addEventListener('click', (event) => {
  const action = (event.target as HTMLElement).closest<HTMLElement>('.act')?.dataset.action
  if (action === 'toggle-chat') toggleChat()
  if (action === 'new-window') openView(focusedGroup.kind === 'editor' ? focusedGroup : editorGroups[0])
  if (action === 'split') splitRight()
  if (action === 'toggle-panel') togglePanel()
})

function isMod(event: KeyboardEvent): boolean {
  return isMac ? event.metaKey && !event.ctrlKey : event.ctrlKey && event.shiftKey && !event.metaKey
}

const SHORTCUTS: Record<string, () => void> = {
  KeyT: () => openView(focusedGroup.kind === 'editor' ? focusedGroup : editorGroups[0]),
  KeyW: () => focusedGroup.active && closeView(focusedGroup.active),
  Backslash: () => splitRight(),
  KeyJ: togglePanel,
  KeyB: toggleChat,
  KeyK: () => focused?.clear(),
  BracketLeft: () => focusedGroup.cycle(-1),
  BracketRight: () => focusedGroup.cycle(1)
}

window.addEventListener('keydown', (event) => {
  let run: (() => void) | undefined
  if (event.ctrlKey && event.shiftKey && event.code === 'Backquote') run = () => openView(panel)
  else if (isMod(event)) run = SHORTCUTS[event.code]
  if (!isMac && event.ctrlKey && event.shiftKey && event.code === 'KeyC') run = () => focused?.copySelection()
  if (!isMac && event.ctrlKey && event.shiftKey && event.code === 'KeyV') {
    run = () => void navigator.clipboard.readText().then((text) => focused?.paste(text))
  }
  if (!run) return
  event.preventDefault()
  event.stopPropagation()
  run()
}, true)

shell.onData((id, data) => views.get(id)?.write(data))
shell.onTitle((id, title) => {
  const view = views.get(id)
  if (view) view.title = title
})
shell.onExit((id) => {
  const view = views.get(id)
  if (view) removeView(view)
})

loadPrefs()
focusedGroup = addEditorGroup()
openView(focusedGroup)
openView(panel)
editorGroups[0].active?.focus()
