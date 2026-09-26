// Turns Ghost's markdown-ish replies into elements: ``` fences and "$ " lines become copyable
// code blocks, "- " lines become lists, `code` and **bold** are styled inline.
export class MessageFormatter {
  private static readonly FENCE = /```([^\n`]*)\n?([\s\S]*?)```/g
  private static readonly INLINE = /(`[^`]+`|\*\*[^*]+\*\*)/g
  private static readonly COMMAND_LINE = /^\s*\$ /
  private static readonly LIST_ITEM = /^\s*[-*] /
  private static readonly COPY_RESET_MS = 1200

  render(container: HTMLElement, text: string): void {
    const fence = new RegExp(MessageFormatter.FENCE)
    let last = 0
    let match: RegExpExecArray | null
    while ((match = fence.exec(text))) {
      this.renderLines(container, text.slice(last, match.index))
      container.append(this.codeBlock(match[2].replace(/\n$/, ''), match[1].trim()))
      last = fence.lastIndex
    }
    this.renderLines(container, text.slice(last))
  }

  private renderLines(container: HTMLElement, text: string): void {
    const lines = text.split('\n')
    let index = 0
    while (index < lines.length) {
      const line = lines[index]
      if (line.trim() === '') {
        index++
      } else if (MessageFormatter.COMMAND_LINE.test(line)) {
        const commands = MessageFormatter.takeWhile(lines, index, MessageFormatter.COMMAND_LINE)
        container.append(this.codeBlock(commands.map((command) => command.replace(MessageFormatter.COMMAND_LINE, '')).join('\n'), 'shell'))
        index += commands.length
      } else if (MessageFormatter.LIST_ITEM.test(line)) {
        const items = MessageFormatter.takeWhile(lines, index, MessageFormatter.LIST_ITEM)
        container.append(this.list(items))
        index += items.length
      } else {
        const paragraph = document.createElement('p')
        this.appendInline(paragraph, line)
        container.append(paragraph)
        index++
      }
    }
  }

  private list(items: string[]): HTMLElement {
    const list = document.createElement('ul')
    for (const item of items) {
      const element = document.createElement('li')
      this.appendInline(element, item.replace(MessageFormatter.LIST_ITEM, ''))
      list.append(element)
    }
    return list
  }

  private appendInline(parent: HTMLElement, text: string): void {
    const token = new RegExp(MessageFormatter.INLINE)
    let last = 0
    let match: RegExpExecArray | null
    while ((match = token.exec(text))) {
      if (match.index > last) parent.append(text.slice(last, match.index))
      parent.append(MessageFormatter.inlineElement(match[0]))
      last = token.lastIndex
    }
    if (last < text.length) parent.append(text.slice(last))
  }

  private codeBlock(code: string, language: string): HTMLElement {
    const label = document.createElement('span')
    label.textContent = language || 'shell'

    const head = document.createElement('div')
    head.className = 'code-head'
    head.append(label, this.copyButton(code))

    const codeElement = document.createElement('code')
    codeElement.textContent = code
    const pre = document.createElement('pre')
    pre.append(codeElement)

    const box = document.createElement('div')
    box.className = 'code-block'
    box.append(head, pre)
    return box
  }

  private copyButton(code: string): HTMLButtonElement {
    const button = document.createElement('button')
    button.className = 'copy-btn'
    button.textContent = 'Copy'
    button.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(code)
        button.textContent = 'Copied'
      } catch {
        button.textContent = 'Failed'
      }
      setTimeout(() => (button.textContent = 'Copy'), MessageFormatter.COPY_RESET_MS)
    })
    return button
  }

  private static inlineElement(token: string): HTMLElement {
    const isCode = token.startsWith('`')
    const element = document.createElement(isCode ? 'code' : 'strong')
    element.textContent = isCode ? token.slice(1, -1) : token.slice(2, -2)
    return element
  }

  private static takeWhile(lines: string[], start: number, pattern: RegExp): string[] {
    const taken: string[] = []
    for (let index = start; index < lines.length && pattern.test(lines[index]); index++) {
      taken.push(lines[index])
    }
    return taken
  }
}
