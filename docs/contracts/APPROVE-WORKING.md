# Working brand approval

- **Status:** Approved
- **Owner:** @mitchelldawkinsjr
- **Approved:** 2026-12-13
- **Recorded by:** SEOS workstream H
- **Source of truth:** `src/approve-working/index.ts` (schema version 1)
- **Machine-readable snapshot:** `tests/fixtures/approve-working/approval-record.json`
- **Executable check:** `node tests/approve-working-check.mjs`

This record approves the **working** product name, initial visual direction, and
V1 MVP scope so feature streams can implement against stable branding and scope
decisions. Approving this record does **not** finalize public branding. The
final logo, trademark, marketing site, store listing, and public launch remain
blocked behind a separate owner sign-off.

The three decision ids are `working-name`, `visual-direction`, and `mvp-scope`.
Consumers import them from `@/approve-working`; nothing in this gate is a
contract for the final public brand.

## Owner sign-off

| Field | Value |
|-------|-------|
| Approver | `@mitchelldawkinsjr` |
| Approved | `2026-12-13` |
| Approval basis | SEOS M0 milestone brief (hub issue #1, work thread #9) |
| Recorded by | SEOS workstream H implementer |
| Record status | `approved` |

The owner approval covers exactly three decisions:

| Decision id | Decision | Outcome |
|-------------|----------|---------|
| `working-name` | Working product name and tagline | Approved for working use |
| `visual-direction` | Initial visual direction and design tokens | Approved for V1 implementation |
| `mvp-scope` | Capabilities inside and outside V1 | Approved with explicit deferrals |

The validator rejects a record whose status is not `approved`, whose owner or
date is missing, whose decision ids are incomplete or include an unexpected
block, or whose public-branding flag has been flipped before the separate owner
gate.

## D1 — Working product name: `Abide`

| Field | Approved value |
|-------|----------------|
| Working name | `Abide` |
| Tagline | Focus with purpose. Rest in His presence. |
| Status | Working name only; not a final trademark |

**Usage:** the temporary product name for the app shell, PWA manifest, source
code, and internal documentation until public branding is finalized. The
existing shell and manifest already render this name and tagline, so V1 does not
need a naming migration before release.

**Rationale:** short, calm, and rooted in John 15. It avoids promising a final
trademark or public brand identity before the owner reviews the final logo,
lockup, and marketing surface.

## D2 — Initial visual direction: Quiet nature

A calm, nature-inspired interface: warm cream surfaces, forest and moss text,
sage borders, and a single muted-gold accent for earned progress. Interface
chrome stays quiet so Scripture, breathing, and artwork carry the emotional
weight. This direction is implemented through the shared design tokens in
`src/index.css`; the check fails if the approval record and CSS diverge.

### Palette

| Token | Hex | Role |
|-------|-----|------|
| `--color-abide-forest` | `#2d4a3e` | Primary brand color, headings, and PWA theme color |
| `--color-abide-moss` | `#4a6b5c` | Secondary text, links, and supportive accents |
| `--color-abide-sage` | `#8faa9b` | Borders, dividers, and quiet decorative surfaces |
| `--color-abide-mist` | `#e8efe9` | Soft raised surfaces and subtle background washes |
| `--color-abide-cream` | `#f7f5f0` | Page background and PWA background color |
| `--color-abide-gold` | `#c4a574` | Single celebratory accent for earned artwork progress |
| `--color-abide-ink` | `#1a2420` | Primary body text and high-contrast controls |

### Typography and shape

| Token | Role |
|-------|------|
| `--font-abide-serif` | Display and headings; quiet, literary, and unhurried |
| `--font-abide-sans` | Body copy, labels, timer digits, and controls |
| `--radius-abide` | Shared card and control corner radius |
| `--shadow-abide-soft` | Soft elevation for raised surfaces |

### Motion, imagery, and accessibility

- **Motion:** functional transitions between 150 and 300 milliseconds with an
  ease-out curve. No looping decorative motion during focus.
- **Reduced motion:** honor `prefers-reduced-motion` by removing non-essential
  transforms, fades, and breathing-style scaling while keeping state changes
  clear.
- **Imagery:** original vector nature artwork only. No stock photography,
  third-party illustration, or generated imagery in V1.
- **Accessibility:** WCAG 2.1 AA contrast for body text, visible focus rings,
  44-pixel touch targets, no color-only status, and optional motion, sound, and
  wake lock.

## D3 — V1 MVP scope

### In scope

| ID | Capability | Milestone |
|----|------------|-----------|
| `timer` | Idle, ready, focus, short-break, long-break, and paused states with deadline recovery | M1 |
| `tasks` | Lightweight task list with one active task and focus-session counts | M1 |
| `scripture` | Offline World English Bible passages at focus start and breaks | M2 |
| `breathing` | Four-by-four box breathing synced to the break timer | M2 |
| `artwork` | Progressive original artwork revealed by completed focus sessions | M2 |
| `settings` | Durations, sound, breathing, artwork choice, and wake-lock preferences | M3 |
| `persistence` | Local-only versioned persistence with atomic completion and recovery | M0 |
| `offline-install` | Installable PWA shell with offline use and an update banner | M3 |
| `responsive-shell` | Responsive, accessible app shell built on shared design tokens | M0 |

### Out of scope

| ID | Deferred capability | Milestone |
|----|---------------------|-----------|
| `accounts-sync` | Accounts, authentication, and cloud sync across devices | post-v1 |
| `backend-service` | Servers, APIs, databases, and server-side processing | post-v1 |
| `analytics` | Analytics, advertising, and third-party tracking | post-v1 |
| `os-notifications` | Reliable OS-level alarms while the app is closed or suspended | post-v1 |
| `social-sharing` | Social profiles, sharing feeds, and community features | post-v1 |
| `extra-translations` | Additional Bible translations, languages, and localization | post-v1 |
| `public-brand-assets` | Final logo, trademark, marketing site, store listing, and public launch | post-v1 |

Feature streams must not silently add an out-of-scope capability. The `timer`,
`tasks`, `scripture`, `breathing`, `artwork`, `settings`, `persistence`,
`offline-install`, and `responsive-shell` capabilities are the complete V1
surface this approval covers.

## Public branding gate

`publicBranding.finalized` is `false` in the source record. The
`public-brand-assets` item stays out of MVP scope, and
`canFinalizePublicBranding()` returns `false`. Final branding requires a
separate owner sign-off covering the logo, trademark, marketing site, and store
listing. Flipping the flag without that sign-off is rejected by the validator
with `public-branding-finalized-before-approval`.

## Change control

- This approval is version `1` of the working-brand record.
- Changing the working name, tagline, palette tokens, typography, shape tokens,
  or any in-scope/out-of-scope item requires owner approval and a single change
  that updates `src/approve-working/approval.ts`, the snapshot, and this
  document together.
- Superseding approvals get a new date and rationale; previous records stay in
  git history rather than being silently rewritten.
- Final public branding is a different gate and cannot be bundled into this
  change.

## Verification

```bash
node tests/approve-working-check.mjs
npm run test -- src/approve-working
npm run build
npm run lint
```

The executable check verifies the snapshot, owner sign-off, unfinalized public
branding, the shipped shell and PWA metadata, palette/typography/shape agreement
with `src/index.css`, the in/out MVP boundary, mutation fixtures, and this
document's coverage. The Vitest suite covers the same invariants at the module
level, and the repository build and lint run catch type and style regressions.
