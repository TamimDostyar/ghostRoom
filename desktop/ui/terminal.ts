// Terminal panel: xterm.js draws the terminal, the real shell runs in core/terminal.
import { Terminal } from '@xterm/xterm'
import { FitAddon } from '@xterm/addon-fit'
import '@xterm/xterm/css/xterm.css'
import type { TerminalApi } from '../preload'

const shell = (window as unknown as { terminal: TerminalApi }).terminal

const xterm = new Terminal({
  fontFamily: 'Menlo, monospace',
  fontSize: 13,
  cursorBlink: true,
  theme: { background: '#030607', foreground: '#00ff9c', cursor: '#00ff9c' }
})
const fit = new FitAddon()
xterm.loadAddon(fit)

const container = document.getElementById('terminal')!
xterm.open(container)
fit.fit()

// shell output -> screen, keyboard -> shell
shell.onData((data) => xterm.write(data))
xterm.onData((data) => shell.write(data))

// keep the shell's size matched to the panel
xterm.onResize(({ cols, rows }) => shell.resize(cols, rows))
new ResizeObserver(() => fit.fit()).observe(container)

shell.start(xterm.cols, xterm.rows)
const status = document.getElementById('shell-status')!
status.textContent = 'SHELL ONLINE'
status.classList.add('online')
xterm.focus()
