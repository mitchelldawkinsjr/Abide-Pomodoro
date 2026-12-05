# Device testing (V1)

## Automated (CI)

| Check | Command / workflow |
|-------|---------------------|
| Lint, unit tests, build | `.github/workflows/ci.yml` |
| Playwright journeys | `npm run test:e2e` (M1 timer, M3 fullscreen/offline, M4 validation) |
| Bundle budgets | `node scripts/check-bundle.mjs` after `npm run build` |
| Preview artifact | `.github/workflows/deploy-preview.yml` on PRs |

Responsive screenshots for review are captured in `e2e/v1-validation.spec.ts` under `artifacts/issue-24/`.

## Manual verification matrix

| Platform | Install | Offline | Notes |
|----------|---------|---------|-------|
| Desktop Chrome | CI simulates; **owner verify** on target host | Covered by Playwright offline test | Primary reference |
| Desktop Safari | **Owner verify** | **Owner verify** | Fullscreen / audio may differ |
| Android Chrome | **Owner verify** | **Owner verify** | Install banner |
| iOS / iPadOS Safari | **Owner verify** | **Owner verify** | Add to Home Screen only |

This agent run does not have physical iOS/Android hardware attached. Mark platforms as verified in `docs/V1_RELEASE_CHECKLIST.md` when manual testing completes.

## Accessibility spot-checks (automated)

M4 e2e tests cover keyboard focus order, live regions, reduced-motion styling, and break breathing visibility. Full WCAG audit is out of scope for V1 automation; owner should spot-check with VoiceOver or TalkBack before public launch.