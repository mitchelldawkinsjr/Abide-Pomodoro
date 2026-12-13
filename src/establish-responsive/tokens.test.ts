import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  BASE_TOKENS,
  BREAKPOINTS,
  MOTION_TOKENS,
  REDUCED_MOTION_TOKENS,
  SPACING_TOKENS,
  THEME_IDS,
  THEME_TOKENS,
  TOKEN_VERSION,
  TYPOGRAPHY_TOKENS,
  type ThemeColorTokens,
} from './tokens'

const componentDirectory = path.join(process.cwd(), 'src', 'establish-responsive')
const tokensCss = readFileSync(path.join(componentDirectory, 'tokens.css'), 'utf8')
const shellCss = readFileSync(path.join(componentDirectory, 'shell.css'), 'utf8')

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function extractBlock(css: string, selector: string): string {
  const pattern = new RegExp(`${escapeRegExp(selector)}\\s*\\{([^}]*)\\}`, 's')
  const match = pattern.exec(css)
  const block = match?.[1]
  if (!block) {
    throw new Error(`Missing CSS block for ${selector}`)
  }
  return block
}

function normalize(value: string): string {
  return value.replace(/\s+/g, ' ').trim()
}

function parseCustomProperties(block: string): Map<string, string> {
  const declarations = new Map<string, string>()
  const pattern = /(--er-[a-z0-9-]+)\s*:\s*([^;]+);/g
  let match = pattern.exec(block)
  while (match) {
    const name = match[1]
    const value = match[2]
    if (name && value) {
      declarations.set(name, normalize(value))
    }
    match = pattern.exec(block)
  }
  return declarations
}

function parseHex(value: string): [number, number, number] {
  const match = /^#([0-9a-f]{6})$/i.exec(value)
  const hex = match?.[1]
  if (!hex) {
    throw new Error(`Expected a six-digit hex color, received ${value}`)
  }
  const channel = (offset: number) => Number.parseInt(hex.slice(offset, offset + 2), 16) / 255
  return [channel(0), channel(2), channel(4)]
}

function relativeLuminance(value: string): number {
  const [red, green, blue] = parseHex(value).map((channel) =>
    channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4,
  )
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue
}

function contrastRatio(foreground: string, background: string): number {
  const [lighter, darker] = [relativeLuminance(foreground), relativeLuminance(background)].sort(
    (a, b) => b - a,
  )
  return (lighter + 0.05) / (darker + 0.05)
}

describe('design token contract', () => {
  it('exposes a versioned, prefixed token set', () => {
    expect(TOKEN_VERSION).toBe(1)
    expect(Object.keys(BASE_TOKENS).every((name) => name.startsWith('--er-'))).toBe(true)
    expect(Object.keys(THEME_TOKENS['calm-light']).every((name) => name.startsWith('--er-'))).toBe(
      true,
    )
  })

  it('keeps tokens.css in parity with tokens.ts', () => {
    const root = parseCustomProperties(extractBlock(tokensCss, ':root'))

    const expectedRoot = new Map<string, string>([
      ...Object.entries(BASE_TOKENS),
      ...Object.entries(THEME_TOKENS['calm-light']),
    ])

    expect([...root.keys()].sort()).toEqual([...expectedRoot.keys()].sort())
    for (const [name, value] of expectedRoot) {
      expect(root.get(name)).toBe(normalize(value))
    }

    for (const theme of THEME_IDS) {
      const themeBlock =
        theme === 'calm-light'
          ? root
          : parseCustomProperties(extractBlock(tokensCss, `[data-theme='${theme}']`))

      const themeDeclarations = new Map<string, string>(
        theme === 'calm-light'
          ? [...themeBlock].filter(([name]) => name.startsWith('--er-color-'))
          : [...themeBlock],
      )

      const expectedTheme = THEME_TOKENS[theme]
      expect([...themeDeclarations.keys()].sort()).toEqual(
        Object.keys(expectedTheme).sort(),
      )
      for (const name of Object.keys(expectedTheme) as (keyof ThemeColorTokens)[]) {
        expect(themeDeclarations.get(name)).toBe(normalize(expectedTheme[name]))
      }
    }
  })

  it('declares matching reduced-motion overrides for the attribute and media query', () => {
    const attributeBlock = parseCustomProperties(
      extractBlock(tokensCss, "[data-motion='reduce']"),
    )
    const mediaBlock = parseCustomProperties(
      extractBlock(tokensCss, ":root:not([data-motion='full'])"),
    )

    for (const [name, value] of Object.entries(REDUCED_MOTION_TOKENS)) {
      expect(attributeBlock.get(name)).toBe(normalize(value))
      expect(mediaBlock.get(name)).toBe(normalize(value))
    }
    expect(tokensCss).toContain('@media (prefers-reduced-motion: reduce)')
  })

  it('uses every documented responsive breakpoint in the shell stylesheet', () => {
    expect(shellCss).toContain(`@media (min-width: ${BREAKPOINTS.medium})`)
    expect(shellCss).toContain(`@media (min-width: ${BREAKPOINTS.expanded})`)
    expect(shellCss).toContain(`@media (min-width: ${BREAKPOINTS.wide})`)
  })

  it('consumes tokens instead of raw hex colors in the shell stylesheet', () => {
    expect(shellCss).not.toMatch(/#[0-9a-f]{3,8}\b/i)
    expect(shellCss).toContain('var(--er-color-background)')
    expect(shellCss).toContain('var(--er-space-4)')
    expect(shellCss).toContain('var(--er-control-min-size)')
  })
})

describe('token scales', () => {
  it('keeps spacing values on a strictly increasing scale', () => {
    let previous = -1
    for (const value of Object.values(SPACING_TOKENS)) {
      const numeric = value === '0' ? 0 : Number.parseFloat(value)
      expect(Number.isFinite(numeric)).toBe(true)
      expect(numeric).toBeGreaterThan(previous)
      previous = numeric
    }
  })

  it('keeps the numeric type scale in ascending order', () => {
    const sizes = Object.entries(TYPOGRAPHY_TOKENS)
      .filter(([name]) => name.startsWith('--er-font-size-') && name !== '--er-font-size-display')
      .map(([, value]) => Number.parseFloat(value))

    expect(sizes.length).toBeGreaterThan(4)
    for (let index = 1; index < sizes.length; index += 1) {
      expect(sizes[index]).toBeGreaterThan(sizes[index - 1])
    }
    expect(TYPOGRAPHY_TOKENS['--er-font-size-display']).toContain('clamp(')
  })

  it('defines a full and positive motion scale', () => {
    for (const value of Object.values(MOTION_TOKENS)) {
      expect(value.length).toBeGreaterThan(0)
    }
    expect(Object.keys(MOTION_TOKENS).length).toBeGreaterThanOrEqual(8)
  })
})

describe('color theme accessibility', () => {
  function expectContrast(
    theme: ThemeColorTokens,
    foreground: keyof ThemeColorTokens,
    background: keyof ThemeColorTokens,
    minimum: number,
  ) {
    expect(contrastRatio(theme[foreground], theme[background])).toBeGreaterThanOrEqual(minimum)
  }

  for (const themeId of THEME_IDS) {
    it(`${themeId} meets WCAG contrast requirements`, () => {
      const theme = THEME_TOKENS[themeId]

      for (const value of Object.values(theme)) {
        expect(value).toMatch(/^#[0-9a-f]{6}$/i)
      }

      expectContrast(theme, '--er-color-text', '--er-color-background', 7)
      expectContrast(theme, '--er-color-text', '--er-color-surface', 7)
      expectContrast(theme, '--er-color-text-muted', '--er-color-background', 4.5)
      expectContrast(theme, '--er-color-on-accent', '--er-color-accent', 4.5)
      expectContrast(theme, '--er-color-accent', '--er-color-background', 4.5)
      expectContrast(theme, '--er-color-on-danger', '--er-color-danger', 4.5)
      expectContrast(theme, '--er-color-focus-ring', '--er-color-background', 3)
      expectContrast(theme, '--er-color-focus-ring', '--er-color-surface', 3)
      expectContrast(theme, '--er-color-border-strong', '--er-color-surface', 3)
    })
  }
})
