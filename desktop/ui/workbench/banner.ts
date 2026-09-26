export class Banner {
  private static readonly LARGE = [
    ' ██████╗ ██╗  ██╗ ██████╗ ███████╗████████╗██████╗  ██████╗  ██████╗ ███╗   ███╗',
    '██╔════╝ ██║  ██║██╔═══██╗██╔════╝╚══██╔══╝██╔══██╗██╔═══██╗██╔═══██╗████╗ ████║',
    '██║  ███╗███████║██║   ██║███████╗   ██║   ██████╔╝██║   ██║██║   ██║██╔████╔██║',
    '██║   ██║██╔══██║██║   ██║╚════██║   ██║   ██╔══██╗██║   ██║██║   ██║██║╚██╔╝██║',
    '╚██████╔╝██║  ██║╚██████╔╝███████║   ██║   ██║  ██║╚██████╔╝╚██████╔╝██║ ╚═╝ ██║',
    ' ╚═════╝ ╚═╝  ╚═╝ ╚═════╝ ╚══════╝   ╚═╝   ╚═╝  ╚═╝ ╚═════╝  ╚═════╝ ╚═╝     ╚═╝'
  ]

  private static readonly SMALL = [
    '╔═╗╦ ╦╔═╗╔═╗╔╦╗╦═╗╔═╗╔═╗╔╦╗',
    '║ ╦╠═╣║ ║╚═╗ ║ ╠╦╝║ ║║ ║║║║',
    '╚═╝╩ ╩╚═╝╚═╝ ╩ ╩╚═╚═╝╚═╝╩ ╩'
  ]

  private static readonly TINY = ['GHOSTROOM']

  // 5x5 pixel letters for the medium logo.
  private static readonly GLYPHS: Record<string, string[]> = {
    G: ['.###.', '#....', '#..##', '#...#', '.###.'],
    H: ['#...#', '#...#', '#####', '#...#', '#...#'],
    O: ['.###.', '#...#', '#...#', '#...#', '.###.'],
    S: ['.####', '#....', '.###.', '....#', '####.'],
    T: ['#####', '..#..', '..#..', '..#..', '..#..'],
    R: ['####.', '#...#', '####.', '#..#.', '#...#'],
    M: ['#...#', '##.##', '#.#.#', '#...#', '#...#']
  }

  private static readonly GREEN = '\x1b[1;38;2;0;255;156m'
  private static readonly ACCENT = '\x1b[38;2;125;255;190m'
  private static readonly RESET = '\x1b[0m'
  private static readonly TAGLINE = 'Ready when you are Boss.'

  // Largest to smallest; render() picks the first that fits.
  private static readonly LOGOS = [Banner.LARGE, Banner.pixelLogo('GHOSTROOM'), Banner.SMALL, Banner.TINY]

  static render(cols: number): string {
    const logo = Banner.LOGOS.find((lines) => [...lines[0]].length <= cols) ?? Banner.TINY
    const tagline = cols >= Banner.TAGLINE.length ? Banner.TAGLINE : 'Ready, Boss.'
    return [
      '',
      ...logo.map((line) => Banner.GREEN + line + Banner.RESET),
      '',
      Banner.ACCENT + tagline + Banner.RESET,
      '',
      ''
    ].join('\r\n')
  }

  // Draws the word in pixel letters, packing two pixel rows into each text row with half blocks.
  private static pixelLogo(word: string): string[] {
    const pixelRows = [0, 1, 2, 3, 4, 5].map((row) =>
      [...word].map((letter) => Banner.GLYPHS[letter][row] ?? '.....').join('.')
    )
    const lines: string[] = []
    for (let row = 0; row < pixelRows.length; row += 2) {
      const top = pixelRows[row]
      const bottom = pixelRows[row + 1]
      lines.push([...top].map((_, col) => Banner.halfBlock(top[col] === '#', bottom[col] === '#')).join(''))
    }
    return lines
  }

  private static halfBlock(top: boolean, bottom: boolean): string {
    if (top && bottom) return '█'
    if (top) return '▀'
    if (bottom) return '▄'
    return ' '
  }
}
