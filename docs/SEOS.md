# SEOS workstream dependencies

```text
M0 (foundation) ──┬── M1 (timer + tasks)
                  └── M2 (Scripture + breathing + artwork)
                            │
                            ▼
                         M3 (integrated PWA UX)
                            │
                            ▼
                         M4 (release validation)
```

## M0 deliverables (this repository state)

- Vite + React + TypeScript (strict), Tailwind CSS, ESLint, Vitest, Playwright, GitHub Actions CI.
- Shared contracts in `src/lib/contracts.ts` with phase transitions, completion events, and persistence envelope `PersistedAppState`.
- Versioned storage adapter in `src/lib/storage.ts` with parse/validation recovery.
- Responsive shell (`AppShell`, design tokens in `src/index.css`, `Button` control).
- Documentation in `docs/DEVELOPMENT.md` and this file.

## Handoff to M1 / M2

Both streams may start after M0 merges:

| Stream | Imports | Persists via |
|--------|---------|--------------|
| M1 | `TimerSessionState`, `TimerAction`, `Task`, `TaskState`, `TIMER_PHASE_TRANSITIONS` | `PersistedAppState.timer`, `.tasks` |
| M2 | `ScripturePassage`, `BreathingConfig`, `ArtworkProgressState` | `.scripture`, `.artwork` |

M3 owns `SettingsState` UI and merges user-facing flows without altering contract shapes.