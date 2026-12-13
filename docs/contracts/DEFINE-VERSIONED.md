# Versioned data contracts (M0)

Status: active, version 1. Owner: M0. Consumers: M1–M4 feature streams and the
persistence adapter.

This document defines the persisted/imported document shapes shared by Abide
features: **settings**, **tasks**, **completed sessions**, **Scripture
entries**, **breathing preferences**, **artwork manifests**, and **artwork
journey progress**. The inline app-state types in `src/lib/contracts.ts` remain
the in-memory timer/UI contract; the documents here are what may leave or enter
storage, so each one is explicitly versioned.

## Source files

| Path | Purpose |
|------|---------|
| `src/define-versioned/types.ts` | TypeScript types for every document |
| `src/define-versioned/versions.ts` | Supported version per contract and schema paths |
| `src/define-versioned/validate.ts` | Runtime parsers returning structured issues |
| `src/define-versioned/registry.ts` | Contract id → version, schema path, parser |
| `src/define-versioned/defaults.ts` | Canonical v1 defaults |
| `src/define-versioned/index.ts` | Public import surface (`@/define-versioned`) |
| `src/define-versioned/schemas/*.schema.json` | Published JSON Schema (draft 2020-12) |
| `src/define-versioned/contracts.test.ts` | Runtime parser, parity, and integration tests |
| `tests/fixtures/define-versioned/cases.json` | Valid/invalid fixture manifest |
| `tests/define-versioned-check.mjs` | Dependency-free schema + fixture check |

Import contracts and parsers from the public entry point:

```ts
import {
  CONTRACT_REGISTRY,
  parseContract,
  parseSettings,
  DEFAULT_SETTINGS,
} from '@/define-versioned'
```

## Versioning rules

1. Every top-level document carries `schemaVersion`, an integer. Array items do
   **not** carry their own version; the containing document owns it.
2. Version `1` is the baseline defined here. A change is breaking — and requires
   a version bump plus a migration note — if it removes or renames a field,
   changes a field's type, tightens a bound, or changes the meaning of a value.
   Adding a field is also a bump: readers reject unknown fields rather than
   dropping them silently.
3. Readers must call the parser and reject `unsupported_schema_version`. They
   must never coerce a future document into the current shape.
4. Migrations are owned by the persistence stream. This module defines the
   target shape and the version guard; a migration converts older documents and
   then hands the result to the same parser.
5. Each contract version is independent: bumping `artworkManifest` does not bump
   `settings`. `CONTRACT_VERSIONS` in `src/define-versioned/versions.ts` is the
   single place versions are declared.
6. Every contract has a published JSON Schema at
   `src/define-versioned/schemas/<contract-slug>.schema.json`. The schema and the
   TypeScript defaults are checked field-for-field by
   `src/define-versioned/contracts.test.ts`; changing only one fails tests.

## Contract catalog

| Contract id | `$id` | Version | Default document |
|-------------|-------|---------|------------------|
| `settings` | `https://abide.app/contracts/settings/v1` | 1 | `DEFAULT_SETTINGS` |
| `tasks` | `https://abide.app/contracts/tasks/v1` | 1 | `EMPTY_TASKS` |
| `completedSessions` | `https://abide.app/contracts/completed-sessions/v1` | 1 | `EMPTY_COMPLETED_SESSIONS` |
| `scriptureEntries` | `https://abide.app/contracts/scripture-entries/v1` | 1 | none (bundled catalog) |
| `breathingPreferences` | `https://abide.app/contracts/breathing-preferences/v1` | 1 | `DEFAULT_BREATHING_PREFERENCES` |
| `artworkManifest` | `https://abide.app/contracts/artwork-manifest/v1` | 1 | `DEFAULT_ARTWORK_MANIFEST` |
| `artworkJourneyProgress` | `https://abide.app/contracts/artwork-journey-progress/v1` | 1 | `DEFAULT_ARTWORK_JOURNEY_PROGRESS` |

## `settings` — v1

Persisted user preferences. Defaults match the product spec (25/5/15 minutes,
4 sessions per journey, chimes and breathing on, `nature-1`, wake lock off).

| Field | Type | Required | Constraints |
|-------|------|----------|-------------|
| `schemaVersion` | integer | yes | `const 1` |
| `durations` | object | yes | see below |
| `durations.focusMinutes` | integer | yes | ≥ 1 |
| `durations.shortBreakMinutes` | integer | yes | ≥ 1 |
| `durations.longBreakMinutes` | integer | yes | ≥ 1 |
| `durations.focusSessionsPerJourney` | integer | yes | ≥ 1 |
| `soundEnabled` | boolean | yes | — |
| `breathingEnabled` | boolean | yes | gates the breathing preference below |
| `selectedArtworkId` | string | yes | lowercase slug; must exist in the artwork manifest |
| `wakeLockEnabled` | boolean | yes | — |

Cross-document rule (enforced by consumers, not this document): when
`selectedArtworkId` changes, journey progress resets for the new artwork. The
persistence/feature stream owns that transition.

## `tasks` — v1

| Field | Type | Required | Constraints |
|-------|------|----------|-------------|
| `schemaVersion` | integer | yes | `const 1` |
| `tasks[].id` | string | yes | `[A-Za-z0-9][A-Za-z0-9_-]{0,63}`, unique |
| `tasks[].title` | string | yes | any string (may be blank) |
| `tasks[].estimatedFocusSessions` | integer \| null | yes | ≥ 1 when set |
| `tasks[].completedFocusSessions` | integer | yes | ≥ 0 |
| `tasks[].isDone` | boolean | yes | — |
| `tasks[].createdAt` | integer | yes | epoch ms, ≥ 0 |
| `tasks[].updatedAt` | integer | yes | epoch ms, ≥ 0 |
| `activeTaskId` | string \| null | yes | must reference an id in `tasks` |

Cross-field rule: `activeTaskId` must resolve to an entry in the same document.
A dangling pointer is rejected as `unresolved_reference`.

## `completedSessions` — v1

Newest-first interval history. Only `outcome: "completed"` focus sessions earn
task credit and artwork segments; skipped/reset records exist for history.

| Field | Type | Required | Constraints |
|-------|------|----------|-------------|
| `schemaVersion` | integer | yes | `const 1` |
| `sessions[].id` | string | yes | timer session id, `[A-Za-z0-9][A-Za-z0-9_-]{0,63}`; `(id, kind)` unique |
| `sessions[].kind` | enum | yes | `focus`, `shortBreak`, `longBreak` |
| `sessions[].outcome` | enum | yes | `completed`, `skipped`, `reset` |
| `sessions[].startedAt` | integer | yes | epoch ms, ≥ 0 |
| `sessions[].endedAt` | integer | yes | epoch ms, ≥ `startedAt` |
| `sessions[].plannedSeconds` | integer | yes | ≥ 1 |
| `sessions[].elapsedSeconds` | integer | yes | ≥ 0 and ≤ `plannedSeconds` |
| `sessions[].taskId` | string \| null | yes | task id when focus was linked |
| `sessions[].artworkId` | string \| null | yes | artwork slug when a segment was applied |

A focus interval and the break after it share one timer session `id`, so a
record is identified by `(id, kind)`. Repeating a pair is `duplicate_id`.

Cross-field rules: `endedAt >= startedAt` and `elapsedSeconds <=
plannedSeconds`. JSON Schema cannot express these, so the runtime parser
enforces them and reports `out_of_range`.

## `scriptureEntries` — v1

| Field | Type | Required | Constraints |
|-------|------|----------|-------------|
| `schemaVersion` | integer | yes | `const 1` |
| `entries[]` | array | yes | 1–500 items |
| `entries[].id` | string | yes | lowercase slug, unique, e.g. `col-3-23` |
| `entries[].reference` | string | yes | 1–100 chars |
| `entries[].text` | string | yes | 1–2000 chars |
| `entries[].theme` | enum | yes | `focus`, `peace`, `trust`, `strength`, `diligence`, `rest` |
| `entries[].translation` | enum | yes | `WEB` (public domain only in V1) |

The bundled catalog in `src/data/scripturePassages.ts` must validate against
this contract; the test suite parses every bundled passage.

## `breathingPreferences` — v1

| Field | Type | Required | Constraints |
|-------|------|----------|-------------|
| `schemaVersion` | integer | yes | `const 1` |
| `phaseSeconds` | integer | yes | 2–30 (default 4) |
| `rounds` | integer | yes | 1–20 (default 4) |

Whether breathing is offered is controlled by `settings.breathingEnabled`; this
document only stores pacing.

## `artworkManifest` — v1

| Field | Type | Required | Constraints |
|-------|------|----------|-------------|
| `schemaVersion` | integer | yes | `const 1` |
| `manifestVersion` | string | yes | semantic version, e.g. `1.0.0` |
| `artworks[]` | array | yes | 1–50 items |
| `artworks[].id` | string | yes | lowercase slug, unique; referenced by settings/progress |
| `artworks[].title` | string | yes | 1–120 chars |
| `artworks[].segmentCount` | integer | yes | 1–12 |
| `artworks[].sourcePath` | string | yes | repo-relative artwork source: TSX component in `src/components/artwork/`, or SVG under `src/assets/artwork/` / `public/artwork/` |
| `artworks[].credit` | string | yes | 1–120 chars, e.g. `Original artwork (MIT)` |

The default manifest is checked against `src/data/artworkCatalog.ts` (ids,
titles, segment counts) and every `sourcePath` is checked to exist. V1 renders
the artwork from `src/components/artwork/*.tsx`; the manifest allows a future
move to static SVG files without a contract change.

## `artworkJourneyProgress` — v1

| Field | Type | Required | Constraints |
|-------|------|----------|-------------|
| `schemaVersion` | integer | yes | `const 1` |
| `artworkId` | string | yes | lowercase slug |
| `earnedSegments` | integer | yes | 0–64, permanent for the journey |
| `pendingSegments` | integer | yes | 0–64, discarded on skip/reset |

`earnedSegments + pendingSegments` should not exceed the manifest
`segmentCount`; the feature that owns the manifest resolves that check because
the progress document does not embed the manifest.

## Runtime validation

Every parser returns a discriminated result, never throws:

```ts
type ValidationResult<T> =
  | { ok: true; value: T }
  | { ok: false; issues: ValidationIssue[] }

interface ValidationIssue {
  path: string // e.g. "$.tasks[0].title"
  code: IssueCode
  message: string
}
```

Issue codes (stable, safe to switch on):

| Code | Meaning |
|------|---------|
| `not_an_object` | Top-level or nested value is not a JSON object |
| `missing_field` | Required field absent |
| `unexpected_field` | Field is not part of this contract version |
| `invalid_type` | Wrong JSON type (including non-integer numbers) |
| `invalid_value` | Value fails enum, pattern, or non-blank rules |
| `out_of_range` | Number or length outside documented bounds, or a cross-field bound failed |
| `duplicate_id` | Duplicate id within a collection (`(id, kind)` for sessions) |
| `unresolved_reference` | `activeTaskId` does not resolve |
| `unsupported_schema_version` | Version is missing a migration path in this build |

All issues in a document are collected before returning, so callers can log or
display the complete set.

## Verification

| Check | Command |
|-------|---------|
| Runtime parsers, schema parity, bundled-content integration | `npx vitest run src/define-versioned` |
| JSON Schema + fixture + docs check (no dependencies) | `node tests/define-versioned-check.mjs` |

`tests/define-versioned-check.mjs` reads every schema in
`src/define-versioned/schemas/`, validates each fixture listed in
`tests/fixtures/define-versioned/cases.json`, and verifies that this document
names every contract and `$id`. The wiring stream registers it as an npm script;
it is intentionally runnable with plain `node` so CI can call it before or after
the TypeScript build.

## Legacy compatibility

`src/lib/contracts.ts` predates these documents and remains the in-memory app
state. Mapping is one-to-one and lossless at the field level:

| Legacy type | Versioned contract |
|-------------|--------------------|
| `SettingsState` + `TimerDurations` | `settings` (add `schemaVersion`) |
| `TaskState` | `tasks` (add `schemaVersion`) |
| `TimerCompletionEvent` history (not yet persisted) | `completedSessions` |
| `ScripturePassage[]` | `scriptureEntries.entries` |
| `BreathingConfig` | `breathingPreferences` |
| `ArtworkAsset[]` | `artworkManifest.artworks` (add `sourcePath`, `credit`) |
| `ArtworkProgressState` | `artworkJourneyProgress` |

Task titles, estimates, counts and durations have no upper bound because the
current app enforces none, so conversion never clamps, truncates or drops them.
Adding a limit later tightens a bound and needs a version bump.

The persistence stream converts a legacy `PersistedAppState` (which is itself
`version: 1`) into these documents, then validates the result with the parsers
above. Do not add `schemaVersion` to the in-memory types in
`src/lib/contracts.ts`.

## Change checklist

Before changing a contract:

1. Update the TypeScript type and parser (and defaults, if any).
2. Update the matching `src/define-versioned/schemas/*.schema.json`.
3. Bump `CONTRACT_VERSIONS` and the schema `$id`/`schemaVersion` const together.
4. Add or update fixtures and cases in
   `tests/fixtures/define-versioned/cases.json`.
5. Update this document and note the migration in the persistence stream's
   release notes.
6. Run both verification commands above.
