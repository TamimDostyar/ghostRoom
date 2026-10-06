import { screen } from 'electron'
import type { Rectangle } from 'electron'
import { JsonFileStore } from '../../src/core/storage/jsonFileStore'

export class WindowBoundsStore extends JsonFileStore<Rectangle> {
  private static readonly ID = 'window'

  load(): Rectangle | null {
    try {
      const bounds = this.read(WindowBoundsStore.ID)
      return bounds && WindowBoundsStore.isOnScreen(bounds) ? bounds : null
    } catch {
      return null
    }
  }

  save(bounds: Rectangle): void {
    this.write(WindowBoundsStore.ID, bounds)
  }

  private static isOnScreen(bounds: Rectangle): boolean {
    return screen.getAllDisplays().some(({ workArea }) =>
      bounds.x < workArea.x + workArea.width &&
      bounds.x + bounds.width > workArea.x &&
      bounds.y < workArea.y + workArea.height &&
      bounds.y + bounds.height > workArea.y
    )
  }
}
