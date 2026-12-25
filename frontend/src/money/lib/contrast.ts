/** The default accent color, and the example the messages give. */
export const EXAMPLE_ACCENT = '#036B50'
/** WCAG AA for normal text: the least contrast an accent color needs against white. */
export const MIN_CONTRAST = 4.5
const HEX_COLOR = /^#[0-9a-f]{6}$/i
const FULL = 255
// Below this, a channel's light is close to a straight line (from the sRGB standard WCAG uses).
const LINEAR_LIMIT = 0.03928

/** One channel as WCAG's relative luminance needs it: from 0 to 255 to its linear light. */
function channel(value: number): number {
  const c = value / FULL
  return c <= LINEAR_LIMIT ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
}

/** The contrast of a color written as #RRGGBB against white, from 1 to 21, or null if it isn't one.
 * The backend works it out the same way and refuses a color under 4.5. */
export function contrastWithWhite(color: string): number | null {
  if (!HEX_COLOR.test(color)) return null
  const [red, green, blue] = [1, 3, 5].map((i) => channel(Number.parseInt(color.slice(i, i + 2), 16)))
  const luminance = 0.2126 * red + 0.7152 * green + 0.0722 * blue
  // White's luminance is 1. Each side gets 0.05 for the light around the screen, as WCAG asks.
  return 1.05 / (luminance + 0.05)
}

/** The hint under the color box, such as "Contrast against white: 6.5 to 1. It needs at least 4.5 to 1." */
export function contrastHint(color: string): string {
  const ratio = contrastWithWhite(color)
  if (ratio === null) return `Write the color as # and six digits or letters from A to F, such as ${EXAMPLE_ACCENT}.`
  return `Contrast against white: ${(Math.floor(ratio * 10) / 10).toFixed(1)} to 1. It needs at least 4.5 to 1.`
}
