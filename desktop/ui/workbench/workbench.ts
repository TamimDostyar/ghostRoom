import { Bridge } from '../bridge'
import { EditorGroup } from './editorGroup'
import { FindBar } from './findBar'
import { Keyboard } from './keyboard'
import { Layout } from './layout'
import { PanelGroup } from './panelGroup'
import { Sash } from './sash'
import { Shortcuts } from './shortcuts'
import { TerminalView } from './terminalView'
import { TerminalTheme } from './theme'
import type { Group } from './group'
import type { StatusBar } from '../statusBar'

export class Workbench {
  private readonly editorsElement = document.getElementById('editors')!
  private readonly views = new Map<number, TerminalView>()
  private readonly layout = new Layout()
  private readonly panel = new PanelGroup(this)
  private readonly findBar = new FindBar()
  private editorGroups: EditorGroup[] = []
  private focusedGroup: Group = this.panel
  private focused: TerminalView | null = null
  private dragged: TerminalView | null = null

  constructor(private readonly statusBar: StatusBar) {
    document.getElementById('panel')!.append(this.panel.element)
    new Shortcuts(this).install()
    this.bindActivityBar()
    this.listenToShell()
  }

  start(): void {
    this.focusedGroup = this.addEditorGroup()
    this.openView(this.focusedGroup)
    if (this.layout.panelVisible) this.openView(this.panel)
    this.focusedGroup.active?.focus()
  }

  openView(group: Group): TerminalView {
    const view = new TerminalView(this, this.layout.fontSize)
    this.views.set(view.id, view)
    group.add(view)
    this.statusBar.setTerminalCount(this.views.size)
    view.focus()
    return view
  }

  closeView(view: TerminalView): void {
    Bridge.terminal.kill(view.id)
    this.removeView(view)
  }

  newWindow(): void {
    this.openView(this.focusedEditorGroup)
  }

  openPanelTerminal(): void {
    this.openView(this.panel)
  }

  closeActiveView(): void {
    if (this.focusedGroup.active) this.closeView(this.focusedGroup.active)
  }

  splitRight(group: Group = this.focusedGroup): void {
    const after = group instanceof EditorGroup ? group : this.editorGroups[this.editorGroups.length - 1]
    this.openView(this.addEditorGroup(after))
  }

  closeGroup(group: EditorGroup): void {
    for (const view of [...group.views]) {
      Bridge.terminal.kill(view.id)
      this.discard(view)
    }
    this.statusBar.setTerminalCount(this.views.size)
    this.removeEditorGroup(group)
    this.editorGroups[0].active?.focus()
  }

  // The last window stays open (showing shortcut hints) so there is always somewhere to open a tab.
  removeEditorGroup(group: EditorGroup): void {
    if (this.editorGroups.length <= 1) return
    this.editorGroups = this.editorGroups.filter((each) => each !== group)
    if (this.focusedGroup === group) this.focusedGroup = this.editorGroups[0]
    this.renderEditorGroups()
  }

  setPanelVisible(visible: boolean): void {
    this.layout.showPanel(visible)
    if (visible) {
      requestAnimationFrame(() => this.panel.active?.refit())
    } else if (this.focused?.group === this.panel) {
      this.editorGroups[0].active?.focus()
    }
  }

  togglePanel(): void {
    const show = !this.layout.panelVisible
    if (show && this.panel.isEmpty) {
      this.openView(this.panel)
      return
    }
    this.setPanelVisible(show)
    if (show) this.panel.active?.focus()
  }

  toggleChat(): void {
    this.layout.toggleChat()
    const view = this.focused ?? this.focusedEditorGroup.active
    requestAnimationFrame(() => {
      view?.refit()
      if (!this.layout.chatVisible) view?.focus()
    })
  }

  cycleTabs(step: number): void {
    this.focusedGroup.cycle(step)
  }

  clearFocused(): void {
    this.focused?.clear()
  }

  openFind(): void {
    if (this.focused) this.findBar.open(this.focused)
  }

  zoom(step: number): void {
    const size = step === 0 ? TerminalTheme.FONT_SIZE : this.layout.fontSize + step
    this.layout.fontSize = Math.min(TerminalTheme.MAX_FONT_SIZE, Math.max(TerminalTheme.MIN_FONT_SIZE, size))
    this.views.forEach((view) => view.setFontSize(this.layout.fontSize))
  }

  copySelection(): void {
    this.focused?.copySelection()
  }

  async pasteClipboard(): Promise<void> {
    const text = await navigator.clipboard.readText()
    this.focused?.paste(text)
  }

  focusGroup(group: Group): void {
    this.focusedGroup = group
  }

  setFocused(view: TerminalView): void {
    this.focused = view
    if (view.group) this.focusedGroup = view.group
    Bridge.terminal.focus(view.id)
    this.statusBar.setActiveTitle(view.title)
    document.querySelectorAll('.group.focused').forEach((element) => element.classList.remove('focused'))
    view.group?.element.classList.add('focused')
  }

  onTitleChanged(view: TerminalView): void {
    if (view === this.focused) this.statusBar.setActiveTitle(view.title)
  }

  get isDragging(): boolean {
    return this.dragged !== null
  }

  startDrag(view: TerminalView): void {
    this.dragged = view
  }

  endDrag(): void {
    this.dragged = null
    document.querySelectorAll('.drop-target').forEach((element) => element.classList.remove('drop-target'))
  }

  dropInto(target: Group): void {
    const view = this.dragged
    const source = view?.group
    if (!view || !source || source === target) return
    source.remove(view)
    target.add(view)
    this.afterLeaving(source)
    view.focus()
  }

  private get focusedEditorGroup(): EditorGroup {
    return this.focusedGroup instanceof EditorGroup ? this.focusedGroup : this.editorGroups[0]
  }

  private removeView(view: TerminalView): void {
    const group = view.group
    this.discard(view)
    this.statusBar.setTerminalCount(this.views.size)
    if (group) this.afterLeaving(group)
  }

  private discard(view: TerminalView): void {
    this.findBar.forget(view)
    view.group?.remove(view)
    this.views.delete(view.id)
    view.dispose()
    if (this.focused === view) this.focused = null
  }

  private afterLeaving(group: Group): void {
    if (group.isEmpty) group.onEmptied()
    const next = group.active ?? this.focusedGroup.active ?? this.editorGroups.find((each) => each.active)?.active
    if (next) {
      next.focus()
    } else {
      this.statusBar.setActiveTitle('')
    }
  }

  private addEditorGroup(after?: EditorGroup): EditorGroup {
    const group = new EditorGroup(this)
    const index = after ? this.editorGroups.indexOf(after) + 1 : this.editorGroups.length
    this.editorGroups.splice(index, 0, group)
    this.renderEditorGroups()
    return group
  }

  private renderEditorGroups(): void {
    this.editorsElement.replaceChildren()
    this.editorGroups.forEach((group, index) => {
      if (index > 0) {
        const left = this.editorGroups[index - 1]
        const sash = Sash.vertical((event) => EditorGroup.resizePair(left, group, event.clientX))
        this.editorsElement.append(sash.element)
      }
      group.applyWeight()
      this.editorsElement.append(group.element)
    })
  }

  private bindActivityBar(): void {
    const mod = Keyboard.modLabel
    const actions: Record<string, { title: string, run: () => void }> = {
      'toggle-chat': { title: `Ghost chat (${mod}B)`, run: () => this.toggleChat() },
      'new-window': { title: `New window (${mod}T)`, run: () => this.newWindow() },
      'split': { title: `Split window (${mod}\\)`, run: () => this.splitRight() },
      'toggle-panel': { title: `Terminal panel (${mod}J)`, run: () => this.togglePanel() }
    }
    const activity = document.getElementById('activity')!
    activity.querySelectorAll<HTMLElement>('.act').forEach((button) => {
      const title = actions[button.dataset.action ?? '']?.title ?? ''
      button.title = title
      button.setAttribute('aria-label', title)
    })
    activity.addEventListener('click', (event) => {
      const button = (event.target as HTMLElement).closest<HTMLElement>('.act')
      actions[button?.dataset.action ?? '']?.run()
    })
  }

  private listenToShell(): void {
    Bridge.terminal.onData((id, data) => this.views.get(id)?.write(data))
    Bridge.terminal.onTitle((id, title) => {
      const view = this.views.get(id)
      if (view) view.title = title
    })
    Bridge.terminal.onExit((id) => {
      const view = this.views.get(id)
      if (view) this.removeView(view)
    })
  }
}
