// The Baoqi mark in a 0 0 100 100 box: square cells on a 5 x 5 grid (20 units each), touching at the corners,
// with a quarter-round where each outer bar meets its stem.
export const MARK_PATH =
  'M0 0H40V40H20V30A10 10 0 0 0 10 20H0Z M60 0H100V20H90A10 10 0 0 0 80 30V40H60Z M0 40H20V60H0Z M40 40H60V60H40Z M20 60H40V100H0V80H10A10 10 0 0 0 20 70Z M60 60H80V70A10 10 0 0 0 90 80H100V100H60Z'

// The same cells as rectangles, for the hover animation.
export const MARK_BLOCKS: { x: number; y: number; w: number; h: number; dx: number; dy: number; delay: number }[] = [
  { x: 0, y: 0, w: 40, h: 20, dx: -5, dy: -6, delay: 0 },
  { x: 60, y: 0, w: 40, h: 20, dx: 5, dy: -6, delay: 0.12 },
  { x: 20, y: 20, w: 20, h: 20, dx: -2, dy: -2, delay: 0.06 },
  { x: 60, y: 20, w: 20, h: 20, dx: 2, dy: -2, delay: 0.18 },
  { x: 0, y: 40, w: 20, h: 20, dx: -7, dy: 0, delay: 0.1 },
  { x: 40, y: 40, w: 20, h: 20, dx: 0, dy: 0, delay: 0 },
  { x: 20, y: 60, w: 20, h: 20, dx: -2, dy: 2, delay: 0.24 },
  { x: 60, y: 60, w: 20, h: 20, dx: 2, dy: 2, delay: 0.3 },
  { x: 0, y: 80, w: 40, h: 20, dx: -5, dy: 6, delay: 0.2 },
  { x: 60, y: 80, w: 40, h: 20, dx: 5, dy: 6, delay: 0.32 },
]
