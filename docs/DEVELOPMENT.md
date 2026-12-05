# Abide — development guide

## Commands

| Command | Purpose |
|---------|---------|
| `npm run dev` | Vite dev server |
| `npm run build` | Typecheck (`tsc -b`) + production build |
| `npm run preview` | Serve production build locally |
| `npm run lint` | ESLint (strict TypeScript) |
| `npm run test` | Vitest unit/component tests |
| `npm run test:e2e` | Playwright (build + preview + tests) |
| `npm run agent:compose` | Regenerate agent context files |

## Directory layout

| Path | Owner / purpose |
|------|-----------------|
| `src/lib/contracts.ts` | **Shared contracts** — timer, tasks, settings, Scripture, breathing, artwork (M0; consumed by M1–M3) |
| `src/lib/storage.ts` | Versioned `localStorage` adapter (M0) |
| `src/components/` | Reusable UI primitives and shell |
| `src/pages/` | Route-level views |
| `e2e/` | Playwright journeys |
| `docs/SEOS.md` | Milestone dependencies |

## Test expectations

- **Unit:** contracts defaults, storage validation/recovery, shell smoke (`src/**/*.test.ts(x)`).
- **E2E:** M0 shell visibility; M3+ expands to full focus journey, offline, and restoration.
- **CI:** `.github/workflows/ci.yml` runs lint, unit tests, build, agent compose check, and Playwright on PRs.

## Feature boundaries

Do not redefine types in `contracts.ts` from feature branches. Implement behavior in the owning milestone:

- **M1:** timer state machine, tasks, persistence of active sessions (uses `TimerSessionState`, `TaskState`).
- **M2:** Scripture bundle, breathing UI, artwork reveal (uses `ScripturePassage`, `BreathingRuntimeState`, `ArtworkProgressState`).
- **M3:** settings UI, PWA, integration, wake lock, audio.
- **M4:** release validation and deployment — see `docs/INSTALLATION.md`, `docs/PRIVACY.md`, `docs/V1_RELEASE_CHECKLIST.md`, `e2e/v1-validation.spec.ts`.

## Environment

No backend or secrets required for V1. Static hosting (e.g. Cloudflare Pages): build output is `dist/`.