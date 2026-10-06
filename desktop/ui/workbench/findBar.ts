import type { TerminalView } from './terminalView'

export class FindBar {
  private readonly element = document.createElement('div')
  private readonly input = document.createElement('input')
  private view: TerminalView | null = null

  constructor() {
    this.element.className = 'find-bar'
    this.input.placeholder = 'Find'
    this.input.setAttribute('aria-label', 'Find in terminal')
    this.element.append(this.input)

    this.input.addEventListener('input', () => this.view?.findNext(this.input.value, true))
    this.input.addEventListener('keydown', (event) => this.handleKey(event))
  }

  open(view: TerminalView): void {
    if (this.view && this.view !== view) this.view.clearFind()
    this.view = view
    view.element.append(this.element)
    this.input.focus()
    this.input.select()
  }

  close(): void {
    this.element.remove()
    this.view?.clearFind()
    this.view?.focus()
    this.view = null
  }

  forget(view: TerminalView): void {
    if (this.view !== view) return
    this.element.remove()
    this.view = null
  }

  private handleKey(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      this.close()
    } else if (event.key === 'Enter' && event.shiftKey) {
      this.view?.findPrevious(this.input.value)
    } else if (event.key === 'Enter') {
      this.view?.findNext(this.input.value)
    }
  }
}
