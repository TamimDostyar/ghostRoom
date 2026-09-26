export class StatusBar {
  private readonly shell = document.getElementById('shell-status')!
  private readonly driver = document.getElementById('driver-status')!
  private readonly activeTitle = document.getElementById('active-title')!
  private readonly terminalCount = document.getElementById('term-count')!

  setTerminalCount(count: number): void {
    this.terminalCount.textContent = `${count} terminal${count === 1 ? '' : 's'}`
    this.shell.textContent = count > 0 ? '● SHELL ONLINE' : '● SHELL OFFLINE'
    this.shell.classList.toggle('online', count > 0)
  }

  setActiveTitle(title: string): void {
    this.activeTitle.textContent = title
  }

  setDriver(on: boolean): void {
    this.driver.textContent = on ? 'DRIVER ON' : 'DRIVER OFF'
    this.driver.classList.toggle('online', on)
  }
}
