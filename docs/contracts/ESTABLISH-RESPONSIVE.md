# Establish responsive shell and design tokens (M0)

Status: implemented in `src/establish-responsive/`; wiring into `src/main.tsx` and
`src/App.tsx` is owned by the wiring stream.

## Purpose

Provide one responsive application shell, one semantic token system, and one
accessible preference surface for every feature workstream. Feature streams
consume these components; they do not define their own colors, spacing, focus
rings, or motion durations.

Non-goals: this workstream does not change existing routes, persistence,
timer/contracts, or the legacy `src/components/AppShell.tsx`. It supplies
drop-in replacements that the wiring stream links.

## Public API

Import from the workstream entry point:

```ts
import {
  AppShell,
  PreferencesProvider,
  ShellPreferences,
  Button,
  IconButton,
  SegmentedControl,
  VisuallyHidden,
  usePreferences,
  useReducedMotion,
  THEME_TOKENS,
  BREAKPOINTS,
} from '@/establish-responsive'
```

`AppShell` imports `shell.css`, which imports `tokens.css`; consumers do not need
a separate CSS import.

| Export | Responsibility |
|--------|----------------|
| `AppShell` | Skip link, header, primary nav, main landmark, footer, responsive gutters. |
| `PreferencesProvider` | Resolves/persists theme + motion, applies `data-theme`/`data-motion` to `<html>`. |
| `usePreferences` | Reads preference state and setters inside the provider. |
| `useReducedMotion` | Boolean for JS-driven animation decisions. |
| `ShellPreferences` | Accessible theme and motion radio groups for a settings page. |
| `Button` | Base button, `primary`/`secondary`/`ghost`/`danger`, `sm`/`md`/`lg`. |
| `IconButton` | Icon-only button with a required `label` prop. |
| `SegmentedControl` | Native-radio segmented group with `fieldset`/`legend`. |
| `VisuallyHidden` | Screen-reader-only content utility. |
| `tokens.ts` | Typed token source of truth, themes, breakpoints, guards. |

## Token contract

Every custom property is namespaced `--er-`. Color names are semantic, so a
theme change never requires a component change.

### Typography

`--er-font-family-serif`, `--er-font-family-sans`, `--er-font-family-mono`,
`--er-font-size-{xs,sm,base,lg,xl,2xl,3xl,display}`,
`--er-line-height-{tight,snug,normal,relaxed}`,
`--er-font-weight-{regular,medium,semibold,bold}`,
`--er-letter-spacing-{tight,normal,wide}`.

`--er-font-size-display` uses `clamp()` so the shell's `h1` scales between
mobile and desktop without a media query.

### Spacing and layout

`--er-space-{0,1,2,3,4,5,6,8,10,12,16}` (4px base),
`--er-radius-{sm,md,lg,control,full}`,
`--er-shadow-{sm,md,soft}`,
`--er-layout-max` (72rem), `--er-layout-gutter`,
`--er-content-reading-max` (65ch),
`--er-control-min-size` (2.75rem / 44px),
`--er-focus-ring-width` (3px), `--er-focus-ring-offset` (2px).

### Motion

`--er-motion-duration-{instant,fast,base,slow}` and
`--er-motion-ease-{standard,emphasized,exit}`. Components transition only
through these tokens. Reduced motion rewrites the durations to `0.01ms` and
limits iteration to one.

### Color themes

Every theme defines the same semantic keys:

`background`, `surface`, `surface-raised`, `text`, `text-muted`, `border`,
`border-strong`, `accent`, `accent-hover`, `on-accent`, `focus-ring`, `danger`,
`on-danger`, `success`.

| Theme id | Intent |
|----------|--------|
| `calm-light` | Default warm daylight palette. |
| `calm-dark` | Dimmed evening palette. |
| `high-contrast` | Pure black/white with a dark blue accent. |

Contrast is enforced by tests, not convention:

- body text >= 7:1 against background and surface,
- muted text >= 4.5:1,
- accent/on-accent and danger/on-danger >= 4.5:1,
- focus ring and strong border >= 3:1 against surface/background.

## Responsive shell

Breakpoints are documented constants in `tokens.ts` and used verbatim in
`shell.css`:

| Name | Min width | Shell behavior |
|------|-----------|----------------|
| `compact` | 0 | Header wraps; nav becomes a scrollable full-width row; 24px block padding. |
| `medium` | 40rem / 640px | Header stays on one line; nav right-aligns; 32px block padding. |
| `expanded` | 64rem / 1024px | 48px block padding. |
| `wide` | 80rem / 1280px | 64px block padding. |

All horizontal padding uses `--er-layout-gutter`
(`clamp(1rem, 4vw, 2.5rem)`), and content is capped at `--er-layout-max`.

`AppShell` renders, in order: skip link, optional `<header>` with brand/nav,
`<main id="main-content" tabindex="-1">`, optional `<footer>`. `mainId` and
`skipLinkLabel` are configurable; the skip link always targets the main id, and
`main` is programmatically focusable so keyboard users land in content.

Shell styles sit in cascade layers (`theme, base, components, utilities`):
element defaults in `base`, component classes in `components`, so Tailwind
utilities override both.

## Accessible controls

- Focus: every interactive element gets a 3px `--er-color-focus-ring` outline
  with 2px offset; high contrast is also handled by `forced-colors`. The nav
  scroll container is padded so the ring is not clipped.
- Target size: all buttons and segmented options are at least
  `--er-control-min-size` (44px).
- `Button` defaults to `type="button"` to avoid accidental form submission.
- `IconButton` requires `label` and sets `aria-label`; the glyph is
  `aria-hidden` so the accessible name is stable.
- `SegmentedControl` is a `fieldset` with a visible `legend` (or
  `hideLegend` + visually hidden text) containing native radios. Native radios
  provide arrow-key navigation and one tab stop. Option descriptions are
  linked with `aria-describedby`.
- `ShellPreferences` exposes theme and motion as two labelled radio groups.

## Theme and motion behavior

`PreferencesProvider`:

1. Reads `abide.shell.theme` and `abide.shell.motion` from `localStorage` when
   available. With no stored theme it uses `defaultThemePreference`, otherwise
   `system`; motion falls back to `system`. `initialThemePreference` overrides
   the stored choice on every mount, so do not use it to set an app default.
2. Resolves `system` against `prefers-color-scheme: dark` and
   `prefers-reduced-motion: reduce`, and re-resolves when the OS changes.
3. Applies `data-theme="calm-light|calm-dark|high-contrast"`,
   `data-motion="reduce|full"`, and native `color-scheme` to `<html>`.
4. Persists explicit choices; blocked storage degrades to in-memory state.

`data-motion` receives the resolved value, so choosing **Full** overrides an OS
reduced-motion setting. Consumers that have not mounted the provider still
receive the OS reduced-motion fallback from `tokens.css`. JS animations should
call `useReducedMotion()` rather than reading the media query directly.

## Wiring checklist (owned by the wiring stream)

1. Wrap the routed app in `PreferencesProvider` (inside or outside the router;
   it has no router dependency). Pass `defaultThemePreference="calm-light"`:
   existing feature views hardcode light-theme colors and are unreadable on the
   dark background that `system` resolves to on a dark OS.
2. Replace imports of `src/components/AppShell.tsx` with
   `AppShell` from `@/establish-responsive`.
3. Pass the existing brand/nav/footer markup into the `brand`, `nav`, and
   `footer` slots; keep the same links and copy.
4. Mount `ShellPreferences` in the settings surface, inside the provider, once
   feature views use `--er-*` tokens. Until then its dark choices also make
   those views unreadable.
5. Do not edit `src/index.css` for this workstream; `--er-*` tokens are
   independent of the legacy `--color-abide-*` theme and can coexist during
   migration.
6. Prefer `Button`, `IconButton`, and `SegmentedControl` for new controls so
   focus rings and 44px targets stay consistent.

Example:

```tsx
<PreferencesProvider defaultThemePreference="calm-light">
  <AppShell
    brand={<Link to="/">Abide</Link>}
    nav={<Link to="/settings">Settings</Link>}
    footer="World English Bible · Original nature artwork"
  >
    <Routes>{/* existing routes */}</Routes>
  </AppShell>
</PreferencesProvider>
```

## Versioning and change policy

`TOKEN_VERSION` is `1`. Additive token names are backward compatible. Renaming
or removing a token, changing a theme id, or changing the storage keys is a
breaking change: bump `TOKEN_VERSION`, update this document and
`tests/fixtures/establish-responsive/`, and announce it to feature streams.

## Verification

Run from the repository root:

```bash
npx vitest run src/establish-responsive
node tests/establish-responsive-check.mjs
npx eslint src/establish-responsive
npx tsc -b
```

The unit suite proves token/CSS parity, contrast ratios, breakpoints, shell
landmarks, control semantics, preference persistence, and reduced-motion
resolution. The check script independently verifies required files, token
declarations, shell markup hooks, breakpoints, motion fallbacks, target size,
and this document's required sections.

## Known boundaries

- The provider applies attributes in an effect, so the very first paint uses
  `:root` defaults until React mounts. A future SSR/pre-hydration pass can set
  the attributes from a cookie instead of `localStorage`.
- The legacy shell and palette remain untouched by this stream; the wiring
  stream performs the swap and can remove legacy tokens once no imports remain.
