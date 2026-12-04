# Shared contracts reference

Authoritative TypeScript definitions live in `src/lib/contracts.ts`. This document summarizes persistence boundaries and events for implementers.

## Timer (M1)

- **Phases:** `idle` → `ready` → `focus` | `shortBreak` | `longBreak`, with `paused` overlay.
- **Actions:** see `TIMER_PHASE_TRANSITIONS`.
- **Completion events:** `TimerCompletionEvent` with `sessionId` for idempotent credit; skipped/reset focus must not emit focus completion.
- **Persistence:** full `TimerSessionState` including `deadlineAt` and `pausedFromPhase` for reload recovery.

## Tasks (M1)

- `TaskState.tasks` and `activeTaskId`; completed focus increments `completedFocusSessions` once per completion event.

## Settings (M3)

- `SettingsState` defaults in `DEFAULT_SETTINGS`; durations in `DEFAULT_DURATIONS`.

## Scripture (M2)

- `ScripturePassage` bundled offline (WEB); `ScripturePresentationContext` avoids immediate repeat via `lastPassageId` in persistence.

## Breathing (M2)

- `DEFAULT_BREATHING`: 4 seconds × 4 phases × 4 rounds; `BreathingRuntimeState.phaseEndsAt` syncs to break timer.

## Artwork (M2)

- `ArtworkProgressState.earnedSegments` is permanent; `pendingSegments` cleared on skip/reset.

## Storage envelope

- `PersistedAppState.version` must match `STORAGE_SCHEMA_VERSION` (currently `1`).
- Invalid or missing data resets to `DEFAULT_PERSISTED_STATE` via `createLocalStorageAdapter().read()`.