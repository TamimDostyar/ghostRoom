import { Group } from './group'
import { IconButton } from './iconButton'
import { Keyboard } from './keyboard'
import type { Workbench } from './workbench'

// The terminal panel along the bottom. It hides itself when its last terminal closes.
export class PanelGroup extends Group {
  constructor(workbench: Workbench) {
    super(workbench, 'panel')
  }

  protected leadingItems(): HTMLElement[] {
    const title = document.createElement('span')
    title.className = 'strip-title'
    title.textContent = 'TERMINAL'
    return [title]
  }

  protected actionButtons(): HTMLButtonElement[] {
    return [
      IconButton.create(IconButton.PLUS, 'New terminal (Ctrl+Shift+`)', () => this.workbench.openView(this)),
      IconButton.create(IconButton.TRASH, 'Kill terminal', () => this.active && this.workbench.closeView(this.active)),
      IconButton.create(IconButton.HIDE, `Hide panel (${Keyboard.modLabel}J)`, () => this.workbench.setPanelVisible(false))
    ]
  }

  protected reveal(): void {
    this.workbench.setPanelVisible(true)
  }

  onEmptied(): void {
    this.workbench.setPanelVisible(false)
  }
}
