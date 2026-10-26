import { Bridge } from './bridge'

export class ConfigEditor {
  private readonly root = document.getElementById('config-editor')!
  private readonly path = document.getElementById('config-path')!
  private readonly input = document.getElementById('config-input') as HTMLTextAreaElement
  private readonly status = document.getElementById('config-status')!

  constructor() {
    Bridge.config.onOpen(({ filePath, content }) => this.open(filePath, content))
    document.getElementById('config-cancel')!.addEventListener('click', () => this.close())
    document.getElementById('config-save')!.addEventListener('click', () => void this.save())
    document.getElementById('config-restore')!.addEventListener('click', () => void this.restoreDefaults())
  }

  private open(filePath: string, content: string): void {
    this.path.textContent = filePath
    this.input.value = content
    this.status.textContent = ''
    this.root.hidden = false
    this.input.focus()
  }

  private close(): void {
    this.root.hidden = true
  }

  private async save(): Promise<void> {
    this.status.textContent = 'Saving…'
    try {
      await Bridge.config.save(this.path.textContent ?? '', this.input.value)
      this.status.textContent = 'Saved'
    } catch (error) {
      this.status.textContent = error instanceof Error ? error.message : 'Unable to save configuration'
    }
  }

  private async restoreDefaults(): Promise<void> {
    if (!window.confirm('Replace this configuration with the built-in defaults?')) return
    this.status.textContent = 'Restoring defaults…'
    try {
      this.input.value = await Bridge.config.restore(this.path.textContent ?? '')
      this.status.textContent = 'Defaults restored'
    } catch (error) {
      this.status.textContent = error instanceof Error ? error.message : 'Unable to restore defaults'
    }
  }
}
