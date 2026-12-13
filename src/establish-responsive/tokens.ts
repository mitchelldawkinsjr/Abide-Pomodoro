/**
 * Shared design tokens for the responsive application shell (M0).
 *
 * This module is the JavaScript/TypeScript source of truth for values that
 * consumers may need outside CSS (tests, charts, media queries). `tokens.css`
 * mirrors these values as CSS custom properties; `tokens.test.ts` enforces
 * parity so the two can never drift.
 *
 * Naming contract:
 * - Every custom property is prefixed with `--er-` (establish responsive).
 * - Color tokens are semantic (`background`, `text`, `accent`), never named
 *   after a hue, so themes can swap values without changing consumers.
 * - Only `establish-responsive` code and documentation may rely on these
 *   names; feature workstreams consume the shell components.
 */

export const TOKEN_VERSION = 1 as const

/** CSS custom-property prefix reserved for this design system. */
export const TOKEN_PREFIX = '--er-' as const

/** Identifier for a validated color theme. */
export const THEME_IDS = ['calm-light', 'calm-dark', 'high-contrast'] as const

export type ThemeId = (typeof THEME_IDS)[number]

/** Native `color-scheme` advertised to the browser for each theme. */
export const THEME_COLOR_SCHEMES: Record<ThemeId, 'light' | 'dark'> = {
  'calm-light': 'light',
  'calm-dark': 'dark',
  'high-contrast': 'light',
}

/** Semantic color tokens required by every theme. */
export interface ThemeColorTokens {
  '--er-color-background': string
  '--er-color-surface': string
  '--er-color-surface-raised': string
  '--er-color-text': string
  '--er-color-text-muted': string
  '--er-color-border': string
  '--er-color-border-strong': string
  '--er-color-accent': string
  '--er-color-accent-hover': string
  '--er-color-on-accent': string
  '--er-color-focus-ring': string
  '--er-color-danger': string
  '--er-color-on-danger': string
  '--er-color-success': string
}

/**
 * Color themes. All combinations used by the shell meet WCAG 2.2 contrast
 * requirements; `tokens.test.ts` asserts the exact ratios:
 * body text >= 7:1, muted text >= 4.5:1, accent/on-accent >= 4.5:1,
 * focus ring and strong border >= 3:1.
 */
export const THEME_TOKENS: Record<ThemeId, ThemeColorTokens> = {
  'calm-light': {
    '--er-color-background': '#f7f5f0',
    '--er-color-surface': '#ffffff',
    '--er-color-surface-raised': '#e8efe9',
    '--er-color-text': '#1a2420',
    '--er-color-text-muted': '#43584c',
    '--er-color-border': '#c7d5cb',
    '--er-color-border-strong': '#5f7567',
    '--er-color-accent': '#2d4a3e',
    '--er-color-accent-hover': '#3f6354',
    '--er-color-on-accent': '#f7f5f0',
    '--er-color-focus-ring': '#8a5a12',
    '--er-color-danger': '#8c2f2f',
    '--er-color-on-danger': '#ffffff',
    '--er-color-success': '#2f6b4f',
  },
  'calm-dark': {
    '--er-color-background': '#0f1713',
    '--er-color-surface': '#17231d',
    '--er-color-surface-raised': '#213129',
    '--er-color-text': '#f1f5f1',
    '--er-color-text-muted': '#b3c4b8',
    '--er-color-border': '#33473b',
    '--er-color-border-strong': '#6f8a7a',
    '--er-color-accent': '#a6cbb6',
    '--er-color-accent-hover': '#c0dccb',
    '--er-color-on-accent': '#0f1713',
    '--er-color-focus-ring': '#e6c47c',
    '--er-color-danger': '#f2a0a0',
    '--er-color-on-danger': '#2b0b0b',
    '--er-color-success': '#8fd0a8',
  },
  'high-contrast': {
    '--er-color-background': '#ffffff',
    '--er-color-surface': '#ffffff',
    '--er-color-surface-raised': '#f0f0f0',
    '--er-color-text': '#000000',
    '--er-color-text-muted': '#333333',
    '--er-color-border': '#000000',
    '--er-color-border-strong': '#000000',
    '--er-color-accent': '#003a8c',
    '--er-color-accent-hover': '#002a66',
    '--er-color-on-accent': '#ffffff',
    '--er-color-focus-ring': '#b0004e',
    '--er-color-danger': '#a80000',
    '--er-color-on-danger': '#ffffff',
    '--er-color-success': '#005c2e',
  },
}

/** Typography scale shared by headings, body copy, and controls. */
export const TYPOGRAPHY_TOKENS = {
  '--er-font-family-serif':
    "'Iowan Old Style', 'Palatino Linotype', 'Book Antiqua', Palatino, Georgia, serif",
  '--er-font-family-sans': "'Segoe UI', system-ui, -apple-system, sans-serif",
  '--er-font-family-mono': "ui-monospace, 'SFMono-Regular', Menlo, Consolas, monospace",
  '--er-font-size-xs': '0.75rem',
  '--er-font-size-sm': '0.875rem',
  '--er-font-size-base': '1rem',
  '--er-font-size-lg': '1.125rem',
  '--er-font-size-xl': '1.25rem',
  '--er-font-size-2xl': '1.5rem',
  '--er-font-size-3xl': '1.875rem',
  '--er-font-size-display': 'clamp(2rem, 4vw + 1rem, 3rem)',
  '--er-line-height-tight': '1.15',
  '--er-line-height-snug': '1.3',
  '--er-line-height-normal': '1.55',
  '--er-line-height-relaxed': '1.7',
  '--er-font-weight-regular': '400',
  '--er-font-weight-medium': '500',
  '--er-font-weight-semibold': '600',
  '--er-font-weight-bold': '700',
  '--er-letter-spacing-tight': '-0.015em',
  '--er-letter-spacing-normal': '0',
  '--er-letter-spacing-wide': '0.08em',
} as const

/** Four-pixel spacing scale used for padding, gaps, and rhythm. */
export const SPACING_TOKENS = {
  '--er-space-0': '0',
  '--er-space-1': '0.25rem',
  '--er-space-2': '0.5rem',
  '--er-space-3': '0.75rem',
  '--er-space-4': '1rem',
  '--er-space-5': '1.25rem',
  '--er-space-6': '1.5rem',
  '--er-space-8': '2rem',
  '--er-space-10': '2.5rem',
  '--er-space-12': '3rem',
  '--er-space-16': '4rem',
} as const

export const RADIUS_TOKENS = {
  '--er-radius-sm': '0.375rem',
  '--er-radius-md': '0.75rem',
  '--er-radius-lg': '1rem',
  '--er-radius-control': '999px',
  '--er-radius-full': '9999px',
} as const

export const SHADOW_TOKENS = {
  '--er-shadow-sm': '0 1px 2px rgb(15 23 19 / 8%)',
  '--er-shadow-md': '0 8px 24px rgb(15 23 19 / 12%)',
  '--er-shadow-soft': '0 8px 32px rgb(15 23 19 / 8%)',
} as const

/** Layout and accessibility measurements used by the shell and controls. */
export const LAYOUT_TOKENS = {
  '--er-layout-max': '72rem',
  '--er-layout-gutter': 'clamp(1rem, 4vw, 2.5rem)',
  '--er-content-reading-max': '65ch',
  '--er-control-min-size': '2.75rem',
  '--er-focus-ring-width': '3px',
  '--er-focus-ring-offset': '2px',
  '--er-border-width': '1px',
} as const

export const MOTION_TOKENS = {
  '--er-motion-duration-instant': '0ms',
  '--er-motion-duration-fast': '120ms',
  '--er-motion-duration-base': '200ms',
  '--er-motion-duration-slow': '320ms',
  '--er-motion-ease-standard': 'cubic-bezier(0.2, 0, 0, 1)',
  '--er-motion-ease-emphasized': 'cubic-bezier(0.2, 0, 0, 1.15)',
  '--er-motion-ease-exit': 'cubic-bezier(0.4, 0, 1, 1)',
  '--er-motion-iteration-limit': '1',
} as const

export const Z_INDEX_TOKENS = {
  '--er-z-header': '10',
  '--er-z-skip-link': '100',
  '--er-z-overlay': '1000',
} as const

/**
 * Reduced-motion overrides applied by `[data-motion='reduce']` and, as a
 * fallback for consumers that do not mount `PreferencesProvider`, by the
 * `prefers-reduced-motion: reduce` media query.
 */
export const REDUCED_MOTION_TOKENS = {
  '--er-motion-duration-instant': '0.01ms',
  '--er-motion-duration-fast': '0.01ms',
  '--er-motion-duration-base': '0.01ms',
  '--er-motion-duration-slow': '0.01ms',
  '--er-motion-iteration-limit': '1',
} as const

/** Breakpoints are documented constants; media queries must use these values. */
export const BREAKPOINTS = {
  compact: '0rem',
  medium: '40rem',
  expanded: '64rem',
  wide: '80rem',
} as const

export type Breakpoint = keyof typeof BREAKPOINTS

/** All non-color custom properties declared on `:root` in `tokens.css`. */
export const BASE_TOKENS = {
  ...TYPOGRAPHY_TOKENS,
  ...SPACING_TOKENS,
  ...RADIUS_TOKENS,
  ...SHADOW_TOKENS,
  ...LAYOUT_TOKENS,
  ...MOTION_TOKENS,
  ...Z_INDEX_TOKENS,
} as const

export type BaseTokenName = keyof typeof BASE_TOKENS
export type ColorTokenName = keyof ThemeColorTokens
export type TokenName = BaseTokenName | ColorTokenName

/** Returns every semantic color value for a theme. */
export function getThemeTokens(theme: ThemeId): ThemeColorTokens {
  return THEME_TOKENS[theme]
}

/** Type guard for persisted or user-provided theme identifiers. */
export function isThemeId(value: unknown): value is ThemeId {
  return typeof value === 'string' && THEME_IDS.some((themeId) => themeId === value)
}
