export class IconButton {
  static readonly PLUS = IconButton.svg('<path d="M12 5v14M5 12h14" />')
  static readonly CLOSE = IconButton.svg('<path d="M6 6l12 12M18 6L6 18" />')
  static readonly SPLIT = IconButton.svg('<rect x="3" y="4" width="18" height="16" rx="1" /><path d="M12 4v16" />')
  static readonly TRASH = IconButton.svg('<path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13" />')
  static readonly HIDE = IconButton.svg('<path d="M6 9l6 6 6-6" />')

  static create(icon: string, title: string, onClick: () => void): HTMLButtonElement {
    const button = document.createElement('button')
    button.className = 'tab-action'
    button.title = title
    button.innerHTML = icon
    button.addEventListener('click', (event) => {
      event.stopPropagation()
      onClick()
    })
    return button
  }

  private static svg(paths: string): string {
    return `<svg viewBox="0 0 24 24">${paths}</svg>`
  }
}
