import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, test } from 'vitest'

const css = readFileSync(join(import.meta.dirname, 'brand.css'), 'utf8')
const SRC = join(import.meta.dirname, '..')

// WCAG AA: small text needs 4.5:1, large text such as the pipeline headers needs 3:1.
const SMALL_TEXT = 4.5
const LARGE_TEXT = 3

/** The custom properties declared in the first block whose selector matches. */
function tokensIn(selector: RegExp): Record<string, string> {
  const block = css.match(new RegExp(`${selector.source}\\s*\\{([^}]*)\\}`))
  if (!block) throw new Error(`No block for ${selector}`)
  return Object.fromEntries([...block[1].matchAll(/(--[\w-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]))
}

const light = tokensIn(/:root/)
// Dark mode overrides some tokens and keeps the light value of the rest.
const dark = { ...light, ...tokensIn(/:root\[data-theme="dark"\]/) }

/** A token's value in a mode, following var() references. */
function value(tokens: Record<string, string>, name: string): string {
  const raw = tokens[name]
  if (raw === undefined) throw new Error(`No token ${name}`)
  const ref = raw.match(/^var\((--[\w-]+)\)$/)
  return ref ? value(tokens, ref[1]) : raw
}

function luminance(hex: string): number {
  const full = hex.length === 4 ? hex.replace(/[0-9a-f]/gi, (c) => c + c) : hex
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = Number.parseInt(full.slice(i, i + 2), 16) / 255
    // sRGB to linear light, as WCAG defines it.
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

/** Text token on background token: the text pairs of spec section 11 and the other text in the app. */
const TEXT_PAIRS: [string, string][] = [
  ['--ink', '--panel'],
  ['--ink', '--bg'],
  ['--muted', '--panel'],
  ['--muted', '--bg'],
  ['--ink', '--raised'],
  ['--muted', '--raised'],
  ['--ink', '--neutral'],
  ['--white', '--rasp-d'],
  ['--white', '--cer-d'],
  ['--green-t', '--panel'],
  ['--green-t', '--bg'],
  ['--mari-t', '--panel'],
  ['--mari-t', '--bg'],
  ['--coral-t', '--panel'],
  ['--coral-t', '--bg'],
  ['--cer-t', '--panel'],
  ['--cer-t', '--bg'],
  ['--rasp-t', '--panel'],
  ['--rasp-t', '--bg'],
  ['--coral-t', '--warn-bg'],
  ['--rasp-t', '--error-bg'],
  ['--midnight', '--green'],
  ['--midnight', '--mari'],
  ['--white', '--midnight'],
  ['--on-midnight-soft', '--midnight'],
  ['--on-inverse', '--inverse'],
  // Stage chips: the pipeline header colors, as small text.
  ['--midnight', '--stage-new'],
  ['--midnight', '--stage-qualified'],
  ['--midnight', '--stage-proposal'],
  ['--won-header-text', '--won-header'],
  ['--lost-header-text', '--lost-header'],
]

/** Pipeline header text on header fill, as large text. */
const HEADER_PAIRS: [string, string][] = [
  ['--midnight', '--stage-new'],
  ['--midnight', '--stage-qualified'],
  ['--midnight', '--stage-proposal'],
  ['--white', '--cer-d'],
  ['--won-header-text', '--won-header'],
  ['--lost-header-text', '--lost-header'],
]

function checkPairs(tokens: Record<string, string>) {
  for (const [text, bg] of TEXT_PAIRS) {
    expect(contrast(value(tokens, text), value(tokens, bg)), `${text} on ${bg}`).toBeGreaterThanOrEqual(SMALL_TEXT)
  }
  for (const [text, bg] of HEADER_PAIRS) {
    expect(contrast(value(tokens, text), value(tokens, bg)), `${text} on ${bg}`).toBeGreaterThanOrEqual(LARGE_TEXT)
  }
}

describe('light mode tokens', () => {
  test('keep the brand values', () => {
    expect(value(light, '--bg')).toBe('#f0f4f5')
    expect(value(light, '--panel')).toBe('#fff')
    expect(value(light, '--ink')).toBe('#073b4c')
  })
  test('every text pair meets WCAG AA', () => checkPairs(light))
})

describe('dark mode tokens', () => {
  test('match the spec', () => {
    expect(value(dark, '--bg')).toBe('#04232e')
    expect(value(dark, '--panel')).toBe('#000')
    expect(value(dark, '--ink')).toBe('#cdd8db')
  })
  test('every text pair meets WCAG AA', () => checkPairs(dark))
})

test('no hex or rgb color in the code, so colors stay in brand.css', () => {
  // The documents' default accent color is data the person can change, not a color of the app, and its messages
  // give it as the example.
  const files = readdirSync(SRC, { recursive: true, encoding: 'utf8' }).filter(
    (f) => /\.tsx?$/.test(f) && !/\.test\.tsx?$/.test(f) && f !== 'money/lib/contrast.ts',
  )
  expect(files.length).toBeGreaterThan(0)
  const withColor = files.filter((f) => /#[0-9a-f]{3,8}\b|rgba?\(/i.test(readFileSync(`${SRC}/${f}`, 'utf8')))
  expect(withColor).toEqual([])
})
