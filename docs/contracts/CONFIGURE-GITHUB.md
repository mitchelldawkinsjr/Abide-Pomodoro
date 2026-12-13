# Configure GitHub Actions — CI contract

Owner: SEOS workstream **G** (CI/CD). Scope: `.github/workflows/**` plus this document.
Workflow: [`.github/workflows/ci.yml`](../../.github/workflows/ci.yml).

CI must prove the five gate classes required by milestone **M0**:

1. Linting
2. Type checking
3. Unit tests
4. Production build
5. End-to-end tests

## Required npm script contract

Workflow steps call these canonical scripts. The toolchain workstream (A) and the
wiring stream own `package.json`; **this workstream never edits it**.

| Gate | Canonical script | Current repository script | Transitional fallback in CI |
|------|------------------|---------------------------|-----------------------------|
| Lint | `npm run lint` | `lint` → `eslint .` | none needed |
| Type check | `npm run typecheck` | `typecheck` → `tsc -b` | `npx tsc -b` (now unused) |
| Unit tests | `npm run test` | `test` → `vitest run` | none needed |
| Build | `npm run build` | `build` → `tsc -b && vite build` | none needed |
| End-to-end | `npm run e2e` | `test:e2e` → `playwright test` | `npm run test:e2e` |

Why the fallbacks: A–G land from parallel branches cut from `main`. Workstream A
has added `typecheck`; the wiring stream adds the `e2e` alias and reconciles names.
Until then, the workflow detects the missing script with
`node -p "require('./package.json').scripts.<name>"` and runs the equivalent
command, emitting a GitHub notice. Once the canonical scripts exist, CI calls
them automatically — no workflow edit is required for the fallback to disappear.
The wiring stream should delete the two fallback branches and this table's
"fallback" column in the same change that lands the scripts.

`e2e` must remain an alias of Playwright's runner (`playwright test`); it must
not substitute a different suite. The Playwright config owns the
build/preview lifecycle through its `webServer` block, so `npm run e2e` exercises
a production bundle rather than the dev server.

## Jobs

| Job ID | Display name | Command(s) | Depends on | Artifact |
|--------|--------------|------------|------------|----------|
| `lint` | Lint | `npm run lint`, `npm run agent:compose:check` | — | — |
| `typecheck` | Type check | `npm run typecheck` (fallback `npx tsc -b`) | — | — |
| `unit` | Unit tests | `npm run test` | — | — |
| `build` | Production build | `npm run build`, `npm run check:bundle` | — | `dist` (7 days) |
| `e2e` | End-to-end tests | `npm run e2e` (fallback `npm run test:e2e`) | `build` | `playwright-report`, `test-results` on failure (7 days) |

`agent:compose:check` and `check:bundle` are pre-existing repository guards kept
in place so this workflow does not regress coverage that `main` already
enforced. They are not new product behavior.

## Triggers and execution policy

| Setting | Value | Rationale |
|---------|-------|-----------|
| `push` | `main` | Every merged commit is validated. |
| `pull_request` | `main` | Required status for PRs, including SEOS workstream PRs. |
| `workflow_dispatch` | enabled | Manual re-run without an empty commit. |
| `permissions` | `contents: read` | Least privilege; CI needs no write access. |
| `concurrency` | `ci-<workflow>-<ref>` | A new PR push cancels the superseded run; `main` runs are never cancelled. |
| Node | `22` | Matches `engines.node >=22` added by workstream A and `.nvmrc`. |
| npm cache | `actions/setup-node` `cache: npm` | Uses `package-lock.json`; installs use `npm ci`. |
| Timeouts | 10–20 min per job | Bounds hung browser or build steps. |

## Local reproduction

Run the same commands CI runs, in this order:

```bash
npm ci
npm run lint
npm run agent:compose:check
npm run typecheck
npm run test
npm run build
npm run check:bundle
npx playwright install --with-deps chromium   # first run only
npm run e2e              # or: npm run test:e2e until the wiring alias lands
```

## Verification (workstream G)

Executed locally on `seos/G-96da384a` at merge commit `20bfc8e`, after `npm ci`:

| Check | Command | Result |
|-------|---------|--------|
| Lint | `npm run lint` | exit 0, no findings |
| Type check | `npm run typecheck` | exit 0, no diagnostics |
| Unit tests | `npm run test` | 19 files, 117 tests passed |
| Build | `npm run build` | `tsc -b` + Vite build succeeded; `dist/` emitted |
| Bundle guard | `npm run check:bundle` | passed (CSS 29.6 KiB, app 254.1 KiB, vendor 48.6 KiB) |
| Agent guard | `npm run agent:compose:check` | 2 composed files up to date |
| End-to-end | `npm run test:e2e` | 12 Playwright tests passed in Chromium |

`npm run e2e` is not defined yet; that is the documented handoff to the wiring
stream, not a silent skip. CI will use it as soon as it exists. These are local
results; the GitHub Actions run on the pull request is the CI evidence.

## Boundaries

- This workstream does not change `package.json`, application code, tests, or
  deployment configuration.
- `.github/workflows/deploy-preview.yml` and the `issue-*.yml` automation
  workflows are unchanged.
- New required gates must be added to `ci.yml` and this contract together.
