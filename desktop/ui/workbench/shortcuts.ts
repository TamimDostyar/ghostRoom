import { Keyboard } from './keyboard'
import type { Workbench } from './workbench'

type Action = () => void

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
      BracketRight: () => workbench.cycleTabs(1),
      KeyF: () => workbench.openFind(),
      Equal: () => workbench.zoom(1),
      Minus: () => workbench.zoom(-1),
      Digit0: () => workbench.zoom(0)
    }
  }

  // Capture phase, so these keys are handled before xterm can send them to the shell.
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
