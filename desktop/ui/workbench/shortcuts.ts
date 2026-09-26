import { Keyboard } from './keyboard'
import type { Workbench } from './workbench'

type Action = () => void

// App-wide keys. They are caught before xterm sees them, so they never reach the shell.
export class Shortcuts {
  private readonly modBindings: Record<string, Action>

  constructor(private readonly workbench: Workbench) {
    this.modBindings = {
      KeyT: () => workbench.newWindow(),
      KeyW: () => workbench.closeActiveView(),
      Backslash: () => workbench.splitRight(),
      KeyJ: () => workbench.togglePanel(),
      KeyB: () => workbench.toggleChat(),
      KeyK: () => workbench.clearFocused(),
      BracketLeft: () => workbench.cycleTabs(-1),
      BracketRight: () => workbench.cycleTabs(1)
    }
  }

  install(): void {
    window.addEventListener('keydown', (event) => this.handle(event), true)
  }

  private handle(event: KeyboardEvent): void {
    const action = this.actionFor(event)
    if (!action) return
    event.preventDefault()
    event.stopPropagation()
    action()
  }

  private actionFor(event: KeyboardEvent): Action | undefined {
    const ctrlShift = event.ctrlKey && event.shiftKey
    if (ctrlShift && event.code === 'Backquote') return () => this.workbench.openPanelTerminal()
    // macOS copies and pastes through the Edit menu; other platforms need these.
    if (!Keyboard.isMac && ctrlShift && event.code === 'KeyC') return () => this.workbench.copySelection()
    if (!Keyboard.isMac && ctrlShift && event.code === 'KeyV') return () => void this.workbench.pasteClipboard()
    if (Keyboard.isMod(event)) return this.modBindings[event.code]
    return undefined
  }
}
