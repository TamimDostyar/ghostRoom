import { Terminal } from '@xterm/xterm'
import { FitAddon } from '@xterm/addon-fit'
import { SearchAddon } from '@xterm/addon-search'
import { Unicode11Addon } from '@xterm/addon-unicode11'
import { WebLinksAddon } from '@xterm/addon-web-links'
import { WebglAddon } from '@xterm/addon-webgl'
import '@xterm/xterm/css/xterm.css'
import { Bridge } from '../bridge'
import { Banner } from './banner'
import { IconButton } from './iconButton'
import { Keyboard } from './keyboard'
import { TerminalTheme } from './theme'
import type { Group } from './group'
import type { Workbench } from './workbench'

export class TerminalView {
  private static nextId = 1
  private static bannerShown = false
  private static readonly INTRO_LIMIT = 8000
  private static readonly SCROLLBACK = 10000
  // zsh's PROMPT_SP marker pads to the old width, so replaying it at a new width leaves a stray "%" line.
  private static readonly PROMPT_SP = /(\x1b\[[0-9;]*m)*[%#](\x1b\[[0-9;]*m)* +\r \r/g

  readonly id = TerminalView.nextId++
  readonly element = document.createElement('div')
  readonly tab = document.createElement('div')
  group: Group | null = null

  private readonly label = document.createElement('span')
  private readonly fit = new FitAddon()
  private readonly search = new SearchAddon()
  private readonly xterm: Terminal
  private mounted = false
  // Shell output since the banner, kept until the first command so the banner can be redrawn at a new width.
  private intro: string | null = null

  constructor(private readonly workbench: Workbench, fontSize: number) {
    this.xterm = new Terminal({
      fontFamily: TerminalTheme.FONT_FAMILY,
      fontSize,
      cursorBlink: true,
      scrollback: TerminalView.SCROLLBACK,
      macOptionIsMeta: true,
      allowProposedApi: true,
      theme: TerminalTheme.COLORS
    })
    this.element.className = 'term'
    this.xterm.loadAddon(this.fit)
    this.xterm.loadAddon(this.search)
    this.xterm.loadAddon(new WebLinksAddon((_event, url) => window.open(url)))
    this.xterm.loadAddon(new Unicode11Addon())
    this.xterm.unicode.activeVersion = '11'
    this.xterm.onData((data) => this.handleInput(data))
    this.xterm.onResize(({ cols, rows }) => this.handleResize(cols, rows))
    this.element.addEventListener('focusin', () => workbench.setFocused(this))
    new ResizeObserver(() => this.refit()).observe(this.element)
    this.buildTab()
  }

  get title(): string {
    return this.label.textContent ?? ''
  }

  set title(value: string) {
    this.label.textContent = value
    this.tab.title = value
    this.workbench.onTitleChanged(this)
  }

  // Called once the element is in the page, so xterm can measure its size before the shell starts.
  mount(): void {
    if (this.mounted) return
    this.mounted = true
    this.xterm.open(this.element)
    this.useWebgl()
    this.refit()
    this.showBannerOnce()
    Bridge.terminal.start(this.id, this.xterm.cols, this.xterm.rows)
  }

  refit(): void {
    const visible = this.element.offsetParent !== null
    if (this.mounted && visible) this.fit.fit()
  }

  write(data: string): void {
    if (this.intro !== null) {
      this.intro += data
      if (this.intro.length > TerminalView.INTRO_LIMIT) this.intro = null
    }
    this.xterm.write(data)
  }

  focus(): void {
    this.xterm.focus()
  }

  setFontSize(size: number): void {
    this.xterm.options.fontSize = size
    this.refit()
  }

  findNext(text: string, incremental = false): void {
    this.search.findNext(text, { incremental })
  }

  findPrevious(text: string): void {
    this.search.findPrevious(text)
  }

  clearFind(): void {
    this.search.clearDecorations()
    this.xterm.clearSelection()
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
    this.xterm.dispose()
    this.element.remove()
    this.tab.remove()
  }

  private buildTab(): void {
    this.tab.className = 'tab'
    this.tab.draggable = true
    this.label.textContent = 'shell'
    const close = IconButton.create(IconButton.CLOSE, `Close (${Keyboard.modLabel}W)`, () => this.workbench.closeView(this))
    close.classList.add('tab-close')
    this.tab.append(this.label, close)

    this.tab.addEventListener('click', () => {
      this.group?.activate(this)
      this.focus()
    })
    this.tab.addEventListener('mousedown', (event) => {
      if (event.button === 1) event.preventDefault()
    })
    this.tab.addEventListener('mouseup', (event) => {
      if (event.button === 1) this.workbench.closeView(this)
    })
    this.tab.addEventListener('dragstart', (event) => {
      event.dataTransfer?.setData('text/plain', String(this.id))
      this.tab.classList.add('dragging')
      this.workbench.startDrag(this)
    })
    this.tab.addEventListener('dragend', () => {
      this.tab.classList.remove('dragging')
      this.workbench.endDrag()
    })
  }

  private useWebgl(): void {
    try {
      const webgl = new WebglAddon()
      webgl.onContextLoss(() => webgl.dispose())
      this.xterm.loadAddon(webgl)
    } catch {}
  }

  private handleInput(data: string): void {
    if (data.includes('\r')) this.intro = null
    Bridge.terminal.write(this.id, data)
  }

  private handleResize(cols: number, rows: number): void {
    Bridge.terminal.resize(this.id, cols, rows)
    this.redrawBanner()
  }

  private showBannerOnce(): void {
    if (TerminalView.bannerShown) return
    TerminalView.bannerShown = true
    this.intro = ''
    this.xterm.write(Banner.render(this.xterm.cols))
  }

  private redrawBanner(): void {
    if (this.intro === null) return
    this.xterm.reset()
    this.xterm.write(Banner.render(this.xterm.cols) + this.intro.replace(TerminalView.PROMPT_SP, ''))
  }
}
