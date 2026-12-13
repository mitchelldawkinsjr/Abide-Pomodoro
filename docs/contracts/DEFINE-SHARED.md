# Shared timer contracts

Workstream: **C — shared timer contracts** (milestone M0).
Source of truth: `src/define-shared/timer.ts` (contract id `abide.timer`, version `1`).
Machine-readable snapshot: `tests/fixtures/define-shared/timer-contracts.json`.
Executable check: `node tests/define-shared-check.mjs`.

This document defines the six timer states, their stable ids, deadlines, legal
transitions, transition events, and completion reasons. Feature streams should
implement against the module rather than defining a parallel timer vocabulary.

## Phase ids

| Id | Label | Category | Deadline | Session id | Completion reason |
|----|-------|----------|----------|------------|-------------------|
| `idle` | Idle | resting | none | optional | — |
| `ready` | Ready | resting | none | optional | — |
| `focus` | Focus | running | required | required | `focus-elapsed` |
| `shortBreak` | Short break | running | required | required | `short-break-elapsed` |
| `longBreak` | Long break | running | required | required | `long-break-elapsed` |
| `paused` | Paused | paused | none | required | — |

`shortBreak` and `longBreak` are the machine ids for the human labels
"Short break" and "Long break". They match the application `TimerPhase` union in
`src/lib/contracts.ts`; the unit test fails at compile time if that union grows
without this contract. The `paused` phase is an overlay: `pausedFromPhaseId`
records which running interval will resume and `pausedRemainingMs` the time
left on it.

## Deadlines

```ts
type TimerDeadline =
  | { kind: 'none' }
  | { kind: 'scheduled'; epochMs: number }
```

- Deadlines are **absolute wall-clock milliseconds**, not remaining seconds or
  tick counts. They survive reloads, background tabs, and throttled timers.
- `idle`, `ready`, and `paused` must have `{ kind: 'none' }`.
- `focus`, `shortBreak`, and `longBreak` must have
  `{ kind: 'scheduled', epochMs }` with a finite timestamp.
- A paused state freezes `pausedRemainingMs` (finite, `>= 0`; `null` in every
  other phase). Resuming schedules `now + pausedRemainingMs`, so time spent
  paused, including across reloads, is never counted.
- `remainingMsAt(deadline, nowMs)` returns `null` when there is no deadline and
  otherwise clamps at `0`.
- `isDeadlineReached(deadline, nowMs)` is inclusive: `nowMs >= epochMs`.

## Transition matrix

`reset` is legal from every phase so resetting is always safe (and idempotent
from `idle`). `deadline-reached` is the only cause that produces a completion.

| From | `start` | `pause` | `resume` | `skip` | `reset` | `deadline-reached` |
|------|---------|---------|----------|--------|---------|--------------------|
| `idle` | `ready` | — | — | — | `idle` | — |
| `ready` | `focus` | — | — | — | `idle` | — |
| `focus` | — | `paused` | — | `shortBreak` | `idle` | `shortBreak`, `longBreak` |
| `shortBreak` | — | `paused` | — | `ready` | `idle` | `ready` |
| `longBreak` | — | `paused` | — | `ready` | `idle` | `ready` |
| `paused` | — | — | `focus`, `shortBreak`, `longBreak` | `shortBreak`, `ready` | `idle` | — |

- Focus completion selects `shortBreak` or `longBreak` based on the journey
  counter; the contract admits both targets and the caller decides.
- `paused` resumes to whichever running phase `pausedFromPhaseId` names.
- Skipping `focus` does **not** increment the journey counter and goes to a
  `shortBreak`; skipping either break returns to `ready`.

Helpers: `transitionTargets(from, cause)`, `canTransition(from, cause, to)`,
`allowedCauses(from)`, and the exported `TIMER_TRANSITIONS` table.

## Transition events

```ts
interface TimerTransitionEvent {
  type: 'timer/transition'
  cause: 'start' | 'pause' | 'resume' | 'reset' | 'skip' | 'deadline-reached'
  fromPhaseId: TimerPhaseId
  toPhaseId: TimerPhaseId
  at: number                     // wall-clock ms of the transition
  sessionId: string
  fromDeadline: TimerDeadline
  toDeadline: TimerDeadline
  completion: TimerCompletion | null
}
```

```json
{
  "type": "timer/transition",
  "cause": "deadline-reached",
  "fromPhaseId": "focus",
  "toPhaseId": "shortBreak",
  "at": 1750001500000,
  "sessionId": "sess-focus-01",
  "fromDeadline": { "kind": "scheduled", "epochMs": 1750001500000 },
  "toDeadline": { "kind": "scheduled", "epochMs": 1750001800000 },
  "completion": {
    "type": "timer/completion",
    "reason": "focus-elapsed",
    "completedPhaseId": "focus",
    "sessionId": "sess-focus-01",
    "completedAt": 1750001500000,
    "deadline": { "kind": "scheduled", "epochMs": 1750001500000 },
    "taskId": "task-01"
  }
}
```

Event invariants enforced by `validateTimerTransitionEvent`:

- the pair `(fromPhaseId, cause, toPhaseId)` must exist in the matrix;
- `fromDeadline` / `toDeadline` must satisfy the deadline rule of their phases;
- `cause === 'deadline-reached'` requires a non-null `completion` whose
  `completedPhaseId` equals `fromPhaseId`;
- every other cause must carry `completion: null`;
- `sessionId` must be non-empty whenever either phase requires a session
  (idle-to-idle reset may carry the empty session of `idle`).

## Completion reasons

| Reason | Completed phase | Next phase | Application completion kind |
|--------|-----------------|------------|----------------------------|
| `focus-elapsed` | `focus` | `shortBreak` or `longBreak` | `focus` |
| `short-break-elapsed` | `shortBreak` | `ready` | `shortBreak` |
| `long-break-elapsed` | `longBreak` | `ready` | `longBreak` |

```ts
interface TimerCompletion {
  type: 'timer/completion'
  reason: TimerCompletionReason
  completedPhaseId: RunningPhaseId
  sessionId: string
  completedAt: number
  deadline: TimerDeadline   // always a scheduled deadline
  taskId: string | null
}
```

Rules:

- A completion reason is always an **elapsed interval**. There is no
  `skipped` or `reset` completion reason, so skip/reset cannot credit a focus
  session by construction.
- `reason` must match `completedPhaseId`; `COMPLETION_REASON_BY_PHASE` is the
  authoritative mapping.
- `completedAt` must not precede the elapsed deadline, and `sessionId` must be
  non-empty, so duplicate credit is detectable per session.
- `TimerContractState.creditedCompletions` is an idempotency ledger: each reason
  may appear at most once per state snapshot. Skipping or resetting therefore
  produces no completion and mutates no ledger entry.

## State shape

```ts
interface TimerContractState {
  phaseId: TimerPhaseId
  deadline: TimerDeadline
  pausedFromPhaseId: RunningPhaseId | null   // set only while paused
  pausedRemainingMs: number | null           // set only while paused
  sessionId: string
  completedFocusInJourney: number            // non-negative integer
  creditedCompletions: readonly TimerCompletionReason[]
}
```

Example running state:

```json
{
  "phaseId": "focus",
  "deadline": { "kind": "scheduled", "epochMs": 1750001500000 },
  "pausedFromPhaseId": null,
  "pausedRemainingMs": null,
  "sessionId": "sess-focus-01",
  "completedFocusInJourney": 2,
  "creditedCompletions": []
}
```

Example paused state:

```json
{
  "phaseId": "paused",
  "deadline": { "kind": "none" },
  "pausedFromPhaseId": "focus",
  "pausedRemainingMs": 900000,
  "sessionId": "sess-focus-01",
  "completedFocusInJourney": 2,
  "creditedCompletions": []
}
```

## Runtime validation

`validateTimerState`, `validateTimerCompletion`, and
`validateTimerTransitionEvent` accept `unknown` and return a discriminated
result:

```ts
type TimerStateValidation =
  | { ok: true; value: TimerContractState }
  | { ok: false; errors: readonly { path: string; message: string }[] }
```

Use these at persistence boundaries, storage migration seams, and message
queues. Guards are also exported for lightweight narrowing: `isTimerPhaseId`,
`isRunningPhaseId`, `isTimerCompletionReason`, `isTimerTransitionCause`.

Validation rejects, among other things:

- unknown phase ids, deadline kinds, transition causes, or completion reasons;
- deadlines on `idle`/`ready`/`paused` and missing deadlines on running phases;
- a `paused` state without `pausedFromPhaseId` or `pausedRemainingMs`, or either
  one on a non-paused phase;
- negative or fractional journey counters, empty required session ids;
- malformed or duplicate completion credit;
- illegal transition pairs, missing completions on `deadline-reached`, and
  completions attached to non-completion causes.

## Usage

```ts
import {
  canTransition,
  createIdleTimerState,
  remainingMsAt,
  validateTimerTransitionEvent,
} from '@/define-shared'

const idle = createIdleTimerState()
const next = canTransition(idle.phaseId, 'start', 'ready')

const event = validateTimerTransitionEvent(message)
if (event.ok && event.value.cause === 'deadline-reached') {
  const completion = event.value.completion
  if (completion !== null) {
    creditSession(completion.sessionId, completion.reason)
  }
}
```

## Relationship to `src/lib/contracts.ts`

This module introduces no competing vocabulary. The mapping is:

| Application contract | Shared timer contract |
|----------------------|-----------------------|
| `TimerPhase` | `TimerPhaseId` (identical ids) |
| `TimerSessionState.phase` | `TimerContractState.phaseId` |
| `TimerSessionState.deadlineAt: number \| null` | `TimerDeadline` (`none` / `scheduled`) |
| `TimerSessionState.pausedFromPhase` | `pausedFromPhaseId` |
| `TimerSessionState.pausedRemainingMs?` (absent unless paused) | `pausedRemainingMs` (`null` unless paused) |
| `TimerCompletionKind` | key of `COMPLETION_REASON_BY_PHASE` |
| `TimerCompletionEvent.kind` | `TimerCompletion.reason` (`focus-elapsed`, …) |

`src/define-shared/timer.test.ts` asserts the phase and completion-kind
vocabularies stay in lockstep, so a new application phase forces an update here.

Both persistence validators pass paused states through `normalizePausedTimer`.
A state saved before `pausedRemainingMs` existed keeps what is left of its old
`deadlineAt`; if that has passed, the interval restarts at full length so no
unworked time is credited.

## Verification

```sh
node tests/define-shared-check.mjs
npx vitest run src/define-shared/timer.test.ts
npx tsc -b
npx eslint src/define-shared
```

The check script prints `define-shared timer contract check: 18/18 passed` when
the module, the JSON snapshot, and all valid/invalid fixtures agree.

## Versioning

`TIMER_CONTRACT_VERSION` starts at `1`. Increment it, and add a fixture entry,
for any breaking change to phase ids, the transition matrix, event shapes, or
completion reasons. Additive helpers do not require a version bump. Consumers
should reject snapshots whose `contractId` or `version` they do not understand.
