const LARGE = [
  ' ██████╗ ██╗  ██╗ ██████╗ ███████╗████████╗██████╗  ██████╗  ██████╗ ███╗   ███╗',
  '██╔════╝ ██║  ██║██╔═══██╗██╔════╝╚══██╔══╝██╔══██╗██╔═══██╗██╔═══██╗████╗ ████║',
  '██║  ███╗███████║██║   ██║███████╗   ██║   ██████╔╝██║   ██║██║   ██║██╔████╔██║',
  '██║   ██║██╔══██║██║   ██║╚════██║   ██║   ██╔══██╗██║   ██║██║   ██║██║╚██╔╝██║',
  '╚██████╔╝██║  ██║╚██████╔╝███████║   ██║   ██║  ██║╚██████╔╝╚██████╔╝██║ ╚═╝ ██║',
  ' ╚═════╝ ╚═╝  ╚═╝ ╚═════╝ ╚══════╝   ╚═╝   ╚═╝  ╚═╝ ╚═════╝  ╚═════╝ ╚═╝     ╚═╝',
]

const SMALL = [
  '╔═╗╦ ╦╔═╗╔═╗╔╦╗╦═╗╔═╗╔═╗╔╦╗',
  '║ ╦╠═╣║ ║╚═╗ ║ ╠╦╝║ ║║ ║║║║',
  '╚═╝╩ ╩╚═╝╚═╝ ╩ ╩╚═╚═╝╚═╝╩ ╩',
]

const TINY = ['GHOSTROOM']

// 5x5 pixel glyphs, packed two pixel rows per line with half blocks.
const GLYPHS: Record<string, string[]> = {
  G: ['.###.', '#....', '#..##', '#...#', '.###.'],
  H: ['#...#', '#...#', '#####', '#...#', '#...#'],
  O: ['.###.', '#...#', '#...#', '#...#', '.###.'],
  S: ['.####', '#....', '.###.', '....#', '####.'],
  T: ['#####', '..#..', '..#..', '..#..', '..#..'],
  R: ['####.', '#...#', '####.', '#..#.', '#...#'],
  M: ['#...#', '##.##', '#.#.#', '#...#', '#...#'],
}

function pixelLogo(word: string): string[] {
  const pixels = [0, 1, 2, 3, 4, 5].map((row) =>
    [...word].map((letter) => GLYPHS[letter][row] ?? '.....').join('.')
  )
  const lines: string[] = []
  for (let row = 0; row < pixels.length; row += 2) {
    lines.push([...pixels[row]].map((top, col) => {
      const bottom = pixels[row + 1][col] === '#'
      if (top === '#') return bottom ? '█' : '▀'
      return bottom ? '▄' : ' '
    }).join(''))
  }
  return lines
}

const LOGOS = [LARGE, pixelLogo('GHOSTROOM'), SMALL, TINY]

const GREEN = '\x1b[1;38;2;0;255;156m'
const ACCENT = '\x1b[38;2;125;255;190m'
const RESET = '\x1b[0m'
const TAGLINE = 'Ready when you are Boss.'

export function banner(cols: number): string {
  const logo = LOGOS.find((each) => [...each[0]].length <= cols) ?? TINY
  return [
    '',
    ...logo.map((line) => GREEN + line + RESET),
    '',
    ACCENT + (cols >= TAGLINE.length ? TAGLINE : 'Ready, Boss.') + RESET,
    '',
    '',
  ].join('\r\n')
}
