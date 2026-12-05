# Abide

**Focus with purpose. Rest in His presence.**

Abide is a faith-centered Pomodoro PWA combining Scripture, guided breathing, intentional tasks, and progressive artwork. This repository uses SEOS milestone delivery (M0–M4).

## Quick start

```bash
npm ci
npm run dev
```

| Command | Purpose |
|---------|---------|
| `npm run build` | Production build + typecheck |
| `npm run test` | Vitest |
| `npm run test:e2e` | Playwright |
| `npm run lint` | ESLint |

See [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md) for feature boundaries, [docs/CONTRACTS.md](docs/CONTRACTS.md) for shared types, and [docs/SEOS.md](docs/SEOS.md) for milestone dependencies.

### V1 release docs

| Doc | Purpose |
|-----|---------|
| [docs/INSTALLATION.md](docs/INSTALLATION.md) | Install the PWA on desktop, Android, and iOS |
| [docs/PRIVACY.md](docs/PRIVACY.md) | On-device data and privacy |
| [docs/SCRIPTURE.md](docs/SCRIPTURE.md) | World English Bible attribution |
| [docs/ARTWORK.md](docs/ARTWORK.md) | Original artwork credits |
| [docs/BROWSER_LIMITATIONS.md](docs/BROWSER_LIMITATIONS.md) | Alarms, wake lock, and platform limits |
| [docs/DEVICE_TESTING.md](docs/DEVICE_TESTING.md) | CI vs manual device matrix |
| [docs/V1_RELEASE_CHECKLIST.md](docs/V1_RELEASE_CHECKLIST.md) | Owner sign-off before launch |

## Agent automation

Agent context is composed from [.github/AGENT.md](.github/AGENT.md) via `npm run agent:compose`.