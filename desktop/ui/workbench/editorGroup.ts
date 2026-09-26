import { Group } from './group'
import { IconButton } from './iconButton'
import { Keyboard } from './keyboard'
import type { Workbench } from './workbench'

// A window in the main area. Several can sit side by side; their widths are shared by weight.
export class EditorGroup extends Group {
  private static readonly MIN_WIDTH = 160

  weight = 1

  constructor(workbench: Workbench) {
    super(workbench, 'editor')
    const mod = Keyboard.modLabel
    this.body.dataset.empty = `${mod}T  new window\n${mod}\\  split right\n${mod}J  toggle terminal panel`
  }

  protected actionButtons(): HTMLButtonElement[] {
    const mod = Keyboard.modLabel
    return [
      IconButton.create(IconButton.PLUS, `New window (${mod}T)`, () => this.workbench.openView(this)),
      IconButton.create(IconButton.SPLIT, `Split right (${mod}\\)`, () => this.workbench.splitRight(this)),
      IconButton.create(IconButton.CLOSE, 'Close group', () => this.workbench.closeGroup(this))
    ]
  }

  onEmptied(): void {
    this.workbench.removeEditorGroup(this)
  }

  applyWeight(): void {
    this.element.style.flex = `${this.weight} 1 0`
  }

  // Moves the border between two neighbouring groups to the pointer.
  static resizePair(left: EditorGroup, right: EditorGroup, pointerX: number): void {
    const leftBox = left.element.getBoundingClientRect()
    const totalWidth = leftBox.width + right.element.getBoundingClientRect().width
    const leftWidth = Math.min(totalWidth - EditorGroup.MIN_WIDTH, Math.max(EditorGroup.MIN_WIDTH, pointerX - leftBox.left))
    const totalWeight = left.weight + right.weight
    left.weight = (totalWeight * leftWidth) / totalWidth
    right.weight = totalWeight - left.weight
    left.applyWeight()
    right.applyWeight()
  }
}
