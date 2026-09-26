import type { TerminalView } from './terminalView'
import type { Workbench } from './workbench'

// A strip of tabs above the terminal of the selected tab.
// Subclasses decide which buttons the strip has and what happens when the last tab leaves.
export abstract class Group {
  readonly element = document.createElement('section')
  readonly views: TerminalView[] = []
  active: TerminalView | null = null

  protected readonly strip = document.createElement('div')
  protected readonly tabs = document.createElement('div')
  protected readonly body = document.createElement('div')

  constructor(protected readonly workbench: Workbench, kind: string) {
    this.element.className = `group ${kind}`
    this.strip.className = 'strip'
    this.tabs.className = 'tabs'
    this.body.className = 'group-body'

    const actions = document.createElement('div')
    actions.className = 'strip-actions'
    actions.append(...this.actionButtons())
    this.strip.append(...this.leadingItems(), this.tabs, actions)
    this.element.append(this.strip, this.body)

    this.element.addEventListener('mousedown', () => workbench.focusGroup(this))
    this.acceptDroppedTabs()
    this.updateEmptyState()
  }

  protected abstract actionButtons(): HTMLButtonElement[]

  abstract onEmptied(): void

  protected leadingItems(): HTMLElement[] {
    return []
  }

  // Runs before a tab is added, e.g. to make sure the group is on screen.
  protected reveal(): void {}

  get isEmpty(): boolean {
    return this.views.length === 0
  }

  add(view: TerminalView): void {
    this.reveal()
    view.group = this
    this.views.push(view)
    this.tabs.append(view.tab)
    this.body.append(view.element)
    this.activate(view)
    view.mount()
  }

  remove(view: TerminalView): void {
    const index = this.views.indexOf(view)
    if (index === -1) return
    this.views.splice(index, 1)
    view.group = null
    if (this.active === view) {
      this.active = null
      const neighbour = this.views[Math.min(index, this.views.length - 1)]
      if (neighbour) this.activate(neighbour)
    }
    this.updateEmptyState()
  }

  activate(view: TerminalView): void {
    this.active = view
    for (const each of this.views) {
      each.element.classList.toggle('active', each === view)
      each.tab.classList.toggle('active', each === view)
    }
    this.updateEmptyState()
    requestAnimationFrame(() => view.refit())
  }

  cycle(step: number): void {
    if (!this.active || this.views.length < 2) return
    const index = (this.views.indexOf(this.active) + step + this.views.length) % this.views.length
    this.activate(this.views[index])
    this.views[index].focus()
  }

  private acceptDroppedTabs(): void {
    for (const target of [this.strip, this.body]) {
      target.addEventListener('dragover', (event) => {
        if (!this.workbench.isDragging) return
        event.preventDefault()
        this.element.classList.add('drop-target')
      })
      target.addEventListener('dragleave', () => this.element.classList.remove('drop-target'))
      target.addEventListener('drop', (event) => {
        event.preventDefault()
        this.element.classList.remove('drop-target')
        this.workbench.dropInto(this)
      })
    }
  }

  private updateEmptyState(): void {
    this.element.classList.toggle('empty', this.isEmpty)
  }
}
