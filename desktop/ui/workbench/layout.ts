import { Sash } from './sash'
import { TerminalTheme } from './theme'

interface LayoutPrefs {
  chatWidth?: string
  panelHeight?: string
  chatHidden?: boolean
  panelHidden?: boolean
  fontSize?: number
}

export class Layout {
  private static readonly PREFS_KEY = 'ghostroom.layout'
  private static readonly CHAT_MIN_WIDTH = 200
  private static readonly CHAT_MAX_WIDTH = 520
  private static readonly PANEL_MIN_HEIGHT = 80
  private static readonly EDITORS_MIN_HEIGHT = 120

  private readonly app = document.getElementById('app')!
  private readonly workbench = document.getElementById('workbench')!
  private readonly activityBar = document.getElementById('activity')!
  private terminalFontSize = TerminalTheme.FONT_SIZE

  constructor() {
    new Sash(document.getElementById('chat-sash')!, (event) => this.resizeChat(event))
    new Sash(document.getElementById('panel-sash')!, (event) => this.resizePanel(event))
    this.restore()
  }

  get panelVisible(): boolean {
    return !this.workbench.classList.contains('panel-hidden')
  }

  get fontSize(): number {
    return this.terminalFontSize
  }

  set fontSize(size: number) {
    this.terminalFontSize = size
    this.save()
  }

  get chatVisible(): boolean {
    return !this.app.classList.contains('chat-hidden')
  }

  showPanel(visible: boolean): void {
    this.setPanelHidden(!visible)
    this.save()
  }

  toggleChat(): void {
    this.setChatHidden(this.chatVisible)
    this.save()
  }

  private setPanelHidden(hidden: boolean): void {
    this.workbench.classList.toggle('panel-hidden', hidden)
    this.markActivity('toggle-panel', !hidden)
  }

  private setChatHidden(hidden: boolean): void {
    this.app.classList.toggle('chat-hidden', hidden)
    this.markActivity('toggle-chat', !hidden)
  }

  private resizeChat(event: PointerEvent): void {
    const left = this.app.getBoundingClientRect().left + this.activityBar.offsetWidth
    const width = Layout.clamp(event.clientX - left, Layout.CHAT_MIN_WIDTH, Layout.CHAT_MAX_WIDTH)
    this.app.style.setProperty('--chat-width', `${width}px`)
    this.save()
  }

  private resizePanel(event: PointerEvent): void {
    const box = this.workbench.getBoundingClientRect()
    const height = Layout.clamp(box.bottom - event.clientY, Layout.PANEL_MIN_HEIGHT, box.height - Layout.EDITORS_MIN_HEIGHT)
    this.workbench.style.setProperty('--panel-height', `${height}px`)
    this.save()
  }

  private markActivity(action: string, on: boolean): void {
    this.activityBar.querySelector(`[data-action="${action}"]`)?.classList.toggle('active', on)
  }

  // Storage can be unavailable (private mode, blocked site data); the layout still works without it.
  private save(): void {
    const prefs: LayoutPrefs = {
      chatWidth: this.app.style.getPropertyValue('--chat-width'),
      panelHeight: this.workbench.style.getPropertyValue('--panel-height'),
      chatHidden: !this.chatVisible,
      panelHidden: !this.panelVisible,
      fontSize: this.terminalFontSize
    }
    try {
      localStorage.setItem(Layout.PREFS_KEY, JSON.stringify(prefs))
    } catch {}
  }

  private restore(): void {
    let prefs: LayoutPrefs = {}
    try {
      prefs = JSON.parse(localStorage.getItem(Layout.PREFS_KEY) ?? '{}')
    } catch {}
    if (prefs.chatWidth) this.app.style.setProperty('--chat-width', prefs.chatWidth)
    if (prefs.panelHeight) this.workbench.style.setProperty('--panel-height', prefs.panelHeight)
    if (prefs.chatHidden) this.setChatHidden(true)
    if (prefs.panelHidden) this.setPanelHidden(true)
    if (prefs.fontSize) this.terminalFontSize = prefs.fontSize
  }

  private static clamp(value: number, min: number, max: number): number {
    return Math.min(max, Math.max(min, value))
  }
}
