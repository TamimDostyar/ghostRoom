export class TerminalTheme {
  private static readonly STYLE = getComputedStyle(document.documentElement)

  static readonly FONT_FAMILY = TerminalTheme.cssVar('--font-mono')
  static readonly FONT_SIZE = 13
  static readonly MIN_FONT_SIZE = 8
  static readonly MAX_FONT_SIZE = 32

  // Shades of green, with red and yellow kept distinct so errors and syntax highlighting stay readable.
  static readonly COLORS = {
    background: TerminalTheme.cssVar('--bg'),
    foreground: TerminalTheme.cssVar('--term-text'),
    cursor: TerminalTheme.cssVar('--green'),
    cursorAccent: TerminalTheme.cssVar('--bg'),
    selectionBackground: TerminalTheme.cssVar('--selection'),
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

  private static cssVar(name: string): string {
    return TerminalTheme.STYLE.getPropertyValue(name).trim()
  }
}
