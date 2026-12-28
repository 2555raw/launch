// The PURL mark: an eleven-stitch knit star, drawn square by square from the white logo.
const GRID = [
  '...#...#...',
  '.#.##.##.#.',
  '..#.#.#.#..',
  '##.#...#.##',
  '.##..#..##.',
  '....#.#....',
  '.##..#..##.',
  '##.#...#.##',
  '..#.#.#.#..',
  '.#.##.##.#.',
  '...#...#...',
]
export const LOGO_PATH = GRID.flatMap((row, y) => [...row].map((c, x) => (c === '#' ? `M${x} ${y}h1v1h-1z` : ''))).join('')

