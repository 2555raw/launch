// Ink plum to cream, through the magenta, pink and sky of the banner art. Each step is lighter than the last.
const RAMP = [
  [74, 42, 104],
  [125, 47, 124],
  [203, 86, 168],
  [144, 160, 212],
  [114, 205, 224],
  [246, 184, 206],
  [253, 234, 214],
]
export const DARK_TEXT = '#150d1f'

const luminance = (rgb: number[]) => {
  const [r, g, b] = rgb.map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/** Color i of n, darkest first, with the text color that reads best on it. */
export function shade(i: number, n: number) {
  const at = (n > 1 ? i / (n - 1) : 0) * (RAMP.length - 1)
  const k = Math.min(Math.floor(at), RAMP.length - 2)
  const rgb = RAMP[k].map((v, c) => Math.round(v + (RAMP[k + 1][c] - v) * (at - k)))
  return { bg: `rgb(${rgb.join(' ')})`, text: luminance(rgb) < 0.184 ? '#fff' : DARK_TEXT }
}

/** The same ramp for dark backgrounds: lightest first, without the shades that would sink into the page. */
export function shadeOnDark(i: number, n: number) {
  const skip = Math.ceil(n * 0.4)
  return shade(n - 1 - i + skip, n + skip)
}
