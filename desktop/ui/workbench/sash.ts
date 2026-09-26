type DragListener = (event: PointerEvent) => void

// A draggable divider between two areas.
export class Sash {
  constructor(readonly element: HTMLElement, onDrag: DragListener) {
    element.addEventListener('pointerdown', (event) => {
      element.setPointerCapture(event.pointerId)
      element.classList.add('dragging')
    })
    element.addEventListener('pointermove', (event) => {
      if (element.hasPointerCapture(event.pointerId)) onDrag(event)
    })
    element.addEventListener('pointerup', () => element.classList.remove('dragging'))
  }

  static vertical(onDrag: DragListener): Sash {
    const element = document.createElement('div')
    element.className = 'sash vertical'
    return new Sash(element, onDrag)
  }
}
