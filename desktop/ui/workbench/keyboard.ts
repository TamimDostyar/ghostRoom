import { Bridge } from '../bridge'

export class Keyboard {
  static readonly isMac = Bridge.terminal.platform === 'darwin'
  static readonly modLabel = Keyboard.isMac ? '⌘' : 'Ctrl+Shift+'
  static readonly panelTerminalLabel = Keyboard.isMac ? '⌃⇧`' : 'Ctrl+Shift+`'

  // Cmd on macOS. Elsewhere Ctrl+Shift, so plain Ctrl keys still reach the shell.
  static isMod(event: KeyboardEvent): boolean {
    if (Keyboard.isMac) return event.metaKey && !event.ctrlKey
    return event.ctrlKey && event.shiftKey && !event.metaKey
  }
}
