# Modular feature architecture

**Owner:** M0 foundation (workstream B)
**Status:** Established; feature streams migrate into the canonical layout.
**Registry:** `src/establish-modular/`
**Enforcement:** `node tests/establish-modular-check.mjs`

This document defines where feature code lives, what each workstream owns, and
how modules import from each other. It is the contract that lets the timer,
Scripture/breathing/artwork, and integrated-PWA streams implement independently
against stable interfaces.

## Goals

- One vertical directory per feature with a single public entry point.
- No feature imports another feature's internals; composition happens in the
  shell.
- Shared contracts, UI primitives, persistence, and design tokens are consumed
  through explicit boundaries, never ad-hoc deep paths.
- Ownership is machine-checkable, so a missing module, undeclared dependency,
  dependency cycle, or import violation fails a deterministic check.

## Layering

Dependencies point downward only:

```text
+--------------------------------------------------------------+
| shell                    routes, composition, install/update |
+--------------------------------------------------------------+
| features   timer  tasks  scripture  breathing  artwork  ...  |
+--------------------------------------------------------------+
| shared     contracts | UI | storage | tokens | platform      |
+--------------------------------------------------------------+
```

- **Shared boundaries** never import a feature or the shell.
- **Feature modules** may import shared boundaries and features they declare in
  `dependsOn`; the graph must stay acyclic.
- **Shell** composes features through their public entries. Features must never
  import the shell.

## Directory layout

Canonical target layout:

```text
src/
  features/
    shell/
      index.ts            # public entry: shell composition
    timer/
      index.ts            # public entry: timer hooks/components
    tasks/
      index.ts
    scripture/
      index.ts
    breathing/
      index.ts
    artwork/
      index.ts
    settings/
      index.ts
  establish-modular/      # this registry (M0)
    index.ts              # dependency-free barrel for tooling
    types.ts
    workstreams.ts
    features/*/module.ts  # per-feature boundary manifests
    shared/boundary.ts    # shared component/boundary registry
    shared/index.ts       # shared UI barrel (React)
    platform/index.ts     # PWA and device barrel (M3)
    import-conventions.ts
    boundaries.ts
  lib/contracts.ts        # shared data contracts (SSOT)
  lib/storage.ts          # persistence adapter
  index.css               # design tokens
```

Each `src/features/<feature>/index.ts` exists and re-exports the legacy
implementation, so consumers can import it now. An entry may reach only files
its own module owns.

Today most behaviour still lives in `src/components`, `src/hooks`, `src/lib`,
and `src/data`. `currentPaths` in each manifest records that legacy location so
the registry stays truthful while streams migrate. A feature is "migrated" when
its code lives under `src/features/<feature>/` and its `currentPaths` entry has
been replaced by the canonical directory.

## Module ownership

Each row is a feature module. "May import" lists the only feature entries the
module may use; every module may also import the shared boundaries listed in
`usesShared`.

| Module | Owner | Canonical directory | Public entry | May import features | Current implementation |
|--------|-------|---------------------|--------------|---------------------|------------------------|
| `shell` | M0 | `src/features/shell` | `src/features/shell/index.ts` | `timer`, `tasks`, `scripture`, `breathing`, `artwork`, `settings` | `src/main.tsx`, `src/App.tsx`, `src/components/AppShell.tsx`, `src/components/FocusExperience.tsx`, `src/components/FullscreenView.tsx`, `src/pages/HomePage.tsx` |
| `timer` | M1 | `src/features/timer` | `src/features/timer/index.ts` | `tasks`, `artwork` | `src/hooks/usePomodoroTimer.ts`, `src/components/Timer.tsx`, `src/lib/pomodoroState.ts` |
| `tasks` | M1 | `src/features/tasks` | `src/features/tasks/index.ts` | none | `src/lib/taskManager.ts`, `src/lib/sessionTracker.ts`, `src/components/TaskList.tsx` |
| `scripture` | M2 | `src/features/scripture` | `src/features/scripture/index.ts` | none | `src/lib/scriptureSelection.ts`, `src/components/ScriptureDisplay.tsx`, `src/data/scripturePassages.ts`, `src/data/scriptureAttribution.ts` |
| `breathing` | M2 | `src/features/breathing` | `src/features/breathing/index.ts` | `timer` | `src/lib/breathingEngine.ts`, `src/components/BoxBreathing.tsx`, `src/hooks/useBreakTimer.ts` |
| `artwork` | M2 | `src/features/artwork` | `src/features/artwork/index.ts` | none | `src/lib/artworkProgress.ts`, `src/components/ArtworkReveal.tsx`, `src/components/artwork/CedarMeadowArt.tsx`, `src/components/artwork/MorningWatersArt.tsx`, `src/data/artworkCatalog.ts` |
| `settings` | M3 | `src/features/settings` | `src/features/settings/index.ts` | `artwork` | `src/components/Settings.tsx` |

The feature-to-feature edges above mirror imports that exist today:

| Edge | Why |
|------|-----|
| `timer` -> `tasks` | `Timer.tsx` reads the active task; `usePomodoroTimer` credits completions through `sessionTracker` |
| `timer` -> `artwork` | `usePomodoroTimer` advances and discards artwork progress |
| `breathing` -> `timer` | `useBreakTimer` syncs breathing to the break deadline |
| `settings` -> `artwork` | the settings panel lists the artwork catalog |

A migrating stream imports the target's public entry. Removing an edge (for
example by passing a callback from the shell) is optional later work.

The registry entry for each module lives at
`src/establish-modular/features/<module>/module.ts`; all of them are aggregated
by `src/establish-modular/features/index.ts`.

## Workstream ownership

| Workstream | Title | Owns |
|------------|-------|------|
| M0 | Foundation and shared architecture | repository tooling, shared contracts, persistence adapter, app shell, design tokens, this architecture registry |
| M1 | Timer and tasks | timer state machine, task lifecycle, completion crediting |
| M2 | Scripture, breathing, artwork | offline Scripture bundle, breathing runtime, artwork progression and reveal |
| M3 | Integrated PWA experience | settings UI, cross-feature integration, PWA installation, wake lock, audio, fullscreen |
| M4 | Release validation | release checklist, deployment, browser and device verification |

M3 owns the `settings` module and the `platform` boundary. The shell files stay
M0-owned: M3 integration changes to them need M0 review.

**Change authority**

- `src/lib/contracts.ts` is shared. Changes must be additive where possible and
  reviewed by every consuming workstream. Bump `STORAGE_SCHEMA_VERSION` for
  persisted-shape changes and add a migration through the persistence adapter.
- `src/establish-modular/**` and this document are M0-owned. Feature streams may
  add new shared components only with an M0 review; new feature modules require
  a registry entry here.
- A feature module's `currentPaths`, internals, and tests are owned by the
  workstream in the table. Other streams integrate only through its public
  entry and shared contracts.
- Ownership must stay in sync with `FEATURE_OWNERS` in `src/lib/contracts.ts`;
  the check fails if a module owner drifts.

## Import conventions

Aliases (configured in `tsconfig.app.json` and `vite.config.ts`): `@` maps to
`src/`. Feature imports should use one of these stable specifiers:

| Purpose | Specifier | Example |
|---------|-----------|---------|
| Feature public entry | `@/features/<feature>` | `import { usePomodoroTimer } from '@/features/timer'` |
| Shared data contracts | `@/lib/contracts` | `import type { TimerSessionState } from '@/lib/contracts'` |
| Shared UI primitives | `@/establish-modular/shared` | `import { Button } from '@/establish-modular/shared'` |
| Persistence adapter | `@/lib/storage` | `import { createLocalStorageAdapter } from '@/lib/storage'` |
| PWA and device integration | `@/establish-modular/platform` | `import { useWakeLock } from '@/establish-modular/platform'` |
| Own feature internals | relative path | `import { resolvePhase } from './phase'` |

**Allowed**

- Third-party packages, for example `react`, `react-router-dom`, `vitest`.
- Any shared boundary specifier above.
- `@/features/<dependency>` when `<dependency>` appears in that module's
  `dependsOn` list.
- Relative imports that resolve inside the importing feature's own directory.

**Forbidden**

- Deep feature imports: `@/features/timer/lib/state` (import the public entry).
- Undeclared feature imports: a feature importing a module it does not list in
  `dependsOn`.
- Any feature importing the shell.
- Deep shared imports: `@/lib/storage/internal`, `@/establish-modular/shared/ui`.
- Legacy deep paths: `@/components/*`, `@/hooks/*`, `@/data/*`, `@/pages/*`,
  and `@/lib/*` modules other than the registered boundaries.
- Relative imports that escape the feature directory (`../other-feature/...`).

`src/establish-modular/import-conventions.ts` is the executable form of these
rules: `evaluateFeatureImport(from, specifier, { fromFile })` returns an
`ImportDecision` with `allowed`, `code`, `message`, and a suggested
`replacement`. `src/establish-modular/boundaries.ts` provides
`scanImportSpecifiers` for source-level audits.

Migration is incremental: existing legacy imports keep working, but new code in
`src/features/**` must satisfy the rules, and reviewers should reject new deep
imports. The check enforces the registry and fixtures now; the wiring stream can
later point the scanner at migrated feature directories.

## Shared component boundary

A component is promoted to `src/establish-modular/shared` only when all of the
following hold:

1. Two or more features need it, or it is foundational chrome used everywhere.
2. It carries no feature-specific state, timers, persistence, or domain rules.
3. Its props are typed with shared contracts or plain HTML props.
4. The foundation workstream (M0) owns its accessibility and token usage.

| Primitive | Export | Source | Import from |
|-----------|--------|--------|-------------|
| `button` | `Button` | `src/components/Button.tsx` | `@/establish-modular/shared` |

Rules:

- Import the barrel (`@/establish-modular/shared`), never the source file.
- Shared components may import design tokens and shared contracts only; they
  must not import feature modules.
- Feature-specific composition belongs in `src/features/<feature>/`, not in the
  shared barrel.
- Adding a primitive requires updating `SHARED_COMPONENTS` in
  `src/establish-modular/shared/boundary.ts`, re-exporting it from
  `src/establish-modular/shared/index.ts`, and updating this table.

Registered shared boundaries (M0-owned, except `platform`, which is M3's):

| Boundary | Import from | Source | Purpose |
|----------|-------------|--------|---------|
| `contracts` | `@/lib/contracts` | `src/lib/contracts.ts`, `src/define-versioned/` | single source of truth for data shapes, defaults, and transitions |
| `shared-ui` | `@/establish-modular/shared` | `src/establish-modular/shared/index.ts` | promoted UI primitives |
| `storage` | `@/lib/storage` | `src/lib/storage.ts`, `src/implement-shared/` | versioned, recoverable persistence adapter (localStorage today; IndexedDB is a separate M0 workstream) |
| `platform` | `@/establish-modular/platform` | `src/establish-modular/platform/index.ts` and the files listed in `shared/boundary.ts` | PWA install/update, wake lock, audio, fullscreen |
| `design-tokens` | global CSS | `src/index.css` | typography, spacing, color-theme, radius, and motion tokens |

## Enforcement

Run the architecture check from the repository root:

```bash
node tests/establish-modular-check.mjs
```

It validates:

1. The registry loads with plain Node (no React, no path aliases).
2. Every expected feature is registered exactly once with a canonical
   directory and public entry.
3. The dependency graph has no duplicate, unknown, self, or cyclic edges.
4. Module owners match `FEATURE_OWNERS` in `src/lib/contracts.ts`.
5. Every shared boundary and shared component source exists and the shared
   barrel exports the registered primitives.
6. Feature manifests, declared `currentPaths` and public entries exist; each
   source file has exactly one owner; every real cross-module import is declared.
7. `tests/fixtures/establish-modular/import-cases.json` covers every import
   decision code, and results match expectations.
8. `tests/fixtures/establish-modular/cycle-cases.json` exercises cycle
   detection.
9. This document contains every module/owner row, shared boundary, and alias.

The check exits non-zero on failure. It uses only Node built-ins and native
TypeScript type stripping (Node >= 22.18 or 23.6), so it needs no extra
dependency or build step. `src/establish-modular/check-script.test.ts` runs it
inside `npm run test`, so CI fails when it fails.

## Adding a feature module

1. Create `src/features/<feature>/index.ts` with the public surface only.
2. Add `src/establish-modular/features/<feature>/module.ts` using the
   `FeatureModule` type; list `dependsOn`, `usesShared`, and legacy
   `currentPaths`.
3. Register it in `src/establish-modular/features/index.ts` and, if the feature
   is composed by the app, add it to the shell's `dependsOn`.
4. Add an ownership row to this document and keep `FEATURE_OWNERS` in
   `src/lib/contracts.ts` in sync.
5. Run `node tests/establish-modular-check.mjs`.

Features must not be added to another feature's internals. If two features need
shared behaviour, move it to a shared contract, a shared boundary, or the shell.

## References

- Shared types and defaults: `src/lib/contracts.ts`
- Contracts summary: `docs/CONTRACTS.md`
- Milestone dependencies: `docs/SEOS.md`
- Development commands: `docs/DEVELOPMENT.md`
- Registry API: `src/establish-modular/index.ts`
