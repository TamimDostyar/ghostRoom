export class TerminalTheme {
  static readonly FONT_FAMILY = 'Menlo, "DejaVu Sans Mono", monospace'
  static readonly FONT_SIZE = 13

  // Shades of green, with red and yellow kept distinct so errors and syntax highlighting stay readable.
  static readonly COLORS = {
    background: '#020604',
    foreground: '#9fffc9',
    cursor: '#00ff9c',
    cursorAccent: '#020604',
    selectionBackground: '#00ff9c40',
    black: '#06120b',
    red: '#ff5f6d',
    green: '#00ff9c',
    yellow: '#d7ff5f',
    blue: '#3de8a0',
    magenta: '#8affc1',
    cyan: '#5fffd7',
    white: '#b8f5d2',
    brightBlack: '#3f6b52',
    brightRed: '#ff8a94',
    brightGreen: '#6dffbd',
    brightYellow: '#e8ff9a',
    brightBlue: '#7bf5c1',
    brightMagenta: '#b8ffd9',
    brightCyan: '#9dffe6',
    brightWhite: '#eafff3'
  }
}
