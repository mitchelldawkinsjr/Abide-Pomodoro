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

## Agent automation

Agent context is composed from [.github/AGENT.md](.github/AGENT.md) via `npm run agent:compose`.