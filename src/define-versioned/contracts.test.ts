import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { ARTWORK_CATALOG } from '@/data/artworkCatalog'
import { SCRIPTURE_PASSAGES } from '@/data/scripturePassages'
import {
  DEFAULT_BREATHING,
  DEFAULT_DURATIONS,
  DEFAULT_SETTINGS as LEGACY_DEFAULT_SETTINGS,
  IDLE_TIMER_SESSION,
} from '@/lib/contracts'
import { reduceTimer } from '@/lib/pomodoroState'
import { applyFocusCompletionToTasks } from '@/lib/sessionTracker'
import { addTask, updateTask } from '@/lib/taskManager'
import {
  CONTRACT_IDS,
  CONTRACT_REGISTRY,
  CONTRACT_VERSIONS,
  DEFAULT_ARTWORK_JOURNEY_PROGRESS,
  DEFAULT_ARTWORK_MANIFEST,
  DEFAULT_BREATHING_PREFERENCES,
  DEFAULT_SETTINGS,
  EMPTY_COMPLETED_SESSIONS,
  EMPTY_TASKS,
  SCHEMA_VERSION,
  contractSchemaFile,
  isCurrentContractVersion,
  parseArtworkManifest,
  parseCompletedSessions,
  parseContract,
  parseScriptureEntries,
  parseSettings,
  parseTasks,
  type ContractDocuments,
  type ContractId,
  type IssueCode,
} from './index'

// Vitest runs with the repository root as cwd; import.meta.url is not a file
// URL under the jsdom environment.
const REPO_ROOT = process.cwd()
const FIXTURES_DIR = join(REPO_ROOT, 'tests', 'fixtures', 'define-versioned')

interface FixtureCase {
  contract: ContractId
  file: string
  valid: boolean
  code?: IssueCode
  note: string
}

interface FixtureManifest {
  cases: FixtureCase[]
}

interface SchemaDocument {
  $schema: string
  $id: string
  title: string
  'x-abide-contract': { id: string; version: number; owner: string }
  type: string
  additionalProperties: boolean
  required: string[]
  properties: Record<string, unknown>
}

const FIXTURE_MANIFEST = JSON.parse(
  readFileSync(join(FIXTURES_DIR, 'cases.json'), 'utf8'),
) as FixtureManifest

/** Canonical v1 document for every contract, used for parity and mutation tests. */
const CANONICAL_DOCUMENTS: ContractDocuments = {
  settings: DEFAULT_SETTINGS,
  tasks: EMPTY_TASKS,
  completedSessions: EMPTY_COMPLETED_SESSIONS,
  scriptureEntries: { schemaVersion: SCHEMA_VERSION, entries: SCRIPTURE_PASSAGES },
  breathingPreferences: DEFAULT_BREATHING_PREFERENCES,
  artworkManifest: DEFAULT_ARTWORK_MANIFEST,
  artworkJourneyProgress: DEFAULT_ARTWORK_JOURNEY_PROGRESS,
}

function readFixture(relativePath: string): unknown {
  return JSON.parse(readFileSync(join(FIXTURES_DIR, relativePath), 'utf8')) as unknown
}

function readSchema(relativePath: string): SchemaDocument {
  return JSON.parse(readFileSync(join(REPO_ROOT, relativePath), 'utf8')) as SchemaDocument
}

function contractSlug(id: ContractId): string {
  return contractSchemaFile(id).replace('.schema.json', '')
}

function expectValidDocument(id: ContractId, document: unknown): void {
  const result = parseContract(id, document)
  expect(result.ok, `${id} document should be valid: ${JSON.stringify(result)}`).toBe(true)
}

describe('versioned contract registry', () => {
  it('registers all seven contracts at the current version', () => {
    expect(CONTRACT_IDS).toEqual([
      'settings',
      'tasks',
      'completedSessions',
      'scriptureEntries',
      'breathingPreferences',
      'artworkManifest',
      'artworkJourneyProgress',
    ])
    expect(new Set(CONTRACT_IDS).size).toBe(CONTRACT_IDS.length)

    for (const id of CONTRACT_IDS) {
      const definition = CONTRACT_REGISTRY[id]
      expect(definition.id).toBe(id)
      expect(definition.version).toBe(SCHEMA_VERSION)
      expect(CONTRACT_VERSIONS[id]).toBe(SCHEMA_VERSION)
      expect(definition.schemaPath).toBe(`src/define-versioned/schemas/${contractSchemaFile(id)}`)
      expect(isCurrentContractVersion(id, definition.version)).toBe(true)
      expect(isCurrentContractVersion(id, definition.version + 1)).toBe(false)
    }
  })

  it('validates the canonical document for every contract', () => {
    for (const id of CONTRACT_IDS) {
      expectValidDocument(id, CANONICAL_DOCUMENTS[id])
    }
  })
})

describe('published JSON Schemas', () => {
  it('mirror the canonical documents field for field', () => {
    for (const id of CONTRACT_IDS) {
      const schema = readSchema(CONTRACT_REGISTRY[id].schemaPath)
      const document = CANONICAL_DOCUMENTS[id] as unknown as Record<string, unknown>

      expect(schema.$schema).toBe('https://json-schema.org/draft/2020-12/schema')
      expect(schema['x-abide-contract']).toEqual({
        id,
        version: CONTRACT_VERSIONS[id],
        owner: 'M0',
      })
      expect(schema.$id).toBe(
        `https://abide.app/contracts/${contractSlug(id)}/v${String(CONTRACT_VERSIONS[id])}`,
      )
      expect(schema.title.length).toBeGreaterThan(0)
      expect(schema.type).toBe('object')
      expect(schema.additionalProperties).toBe(false)
      expect(schema.properties.schemaVersion).toEqual({ const: CONTRACT_VERSIONS[id] })
      expect([...schema.required].sort()).toEqual(Object.keys(document).sort())
      expect(Object.keys(schema.properties).sort()).toEqual(Object.keys(document).sort())
    }
  })

  it('list only fields that valid fixtures use', () => {
    for (const testCase of FIXTURE_MANIFEST.cases.filter((entry) => entry.valid)) {
      const schema = readSchema(CONTRACT_REGISTRY[testCase.contract].schemaPath)
      const document = readFixture(testCase.file) as Record<string, unknown>
      for (const key of Object.keys(document)) {
        expect(
          Object.keys(schema.properties),
          `${testCase.file} field "${key}" is missing from ${schema.$id}`,
        ).toContain(key)
      }
    }
  })
})

describe('fixtures', () => {
  for (const testCase of FIXTURE_MANIFEST.cases) {
    it(`${testCase.valid ? 'accepts' : 'rejects'} ${testCase.file}`, () => {
      const result = parseContract(testCase.contract, readFixture(testCase.file))

      if (testCase.valid) {
        expect(result.ok, JSON.stringify(result)).toBe(true)
        return
      }

      expect(result.ok).toBe(false)
      if (!result.ok && testCase.code !== undefined) {
        expect(result.issues.map((issue) => issue.code)).toContain(testCase.code)
      }
    })
  }

  it('covers every contract with at least one valid and one invalid case', () => {
    for (const id of CONTRACT_IDS) {
      const cases = FIXTURE_MANIFEST.cases.filter((entry) => entry.contract === id)
      expect(cases.some((entry) => entry.valid), `${id} needs a valid fixture`).toBe(true)
      expect(cases.some((entry) => !entry.valid), `${id} needs an invalid fixture`).toBe(true)
    }
  })
})

describe('schema version guardrails', () => {
  it('rejects every unsupported version instead of coercing it', () => {
    for (const id of CONTRACT_IDS) {
      const document = { ...CANONICAL_DOCUMENTS[id], schemaVersion: 99 }
      const result = parseContract(id, document)

      expect(result.ok, `${id} must reject schemaVersion 99`).toBe(false)
      if (!result.ok) {
        expect(result.issues.map((issue) => issue.code)).toContain(
          'unsupported_schema_version',
        )
      }
    }
  })

  it('rejects documents that omit the version', () => {
    for (const id of CONTRACT_IDS) {
      const stripped: Record<string, unknown> = {
        ...(CANONICAL_DOCUMENTS[id] as unknown as Record<string, unknown>),
      }
      delete stripped.schemaVersion
      const result = parseContract(id, stripped)

      expect(result.ok, `${id} must require schemaVersion`).toBe(false)
      if (!result.ok) {
        expect(result.issues.map((issue) => issue.code)).toContain('missing_field')
      }
    }
  })

  it('rejects additive fields without a version bump', () => {
    for (const id of CONTRACT_IDS) {
      const document = { ...CANONICAL_DOCUMENTS[id], futureField: true }
      const result = parseContract(id, document)

      expect(result.ok, `${id} must reject unknown fields`).toBe(false)
      if (!result.ok) {
        expect(result.issues.map((issue) => issue.code)).toContain('unexpected_field')
      }
    }
  })
})

describe('validation behavior', () => {
  it('reports every problem instead of stopping at the first', () => {
    const result = parseSettings({
      schemaVersion: SCHEMA_VERSION,
      durations: {
        focusMinutes: 0,
        shortBreakMinutes: 5,
        longBreakMinutes: 15,
        focusSessionsPerJourney: 4,
      },
      soundEnabled: 'yes',
      breathingEnabled: true,
      selectedArtworkId: 'Not A Slug',
      wakeLockEnabled: false,
    })

    expect(result.ok).toBe(false)
    if (!result.ok) {
      const codes = result.issues.map((issue) => issue.code)
      expect(result.issues.length).toBeGreaterThanOrEqual(3)
      expect(codes).toContain('out_of_range')
      expect(codes).toContain('invalid_type')
      expect(codes).toContain('invalid_value')
      expect(result.issues.every((issue) => issue.path.startsWith('$'))).toBe(true)
    }
  })

  it('uses actionable paths for nested failures', () => {
    const result = parseContract('tasks', {
      ...EMPTY_TASKS,
      tasks: [
        {
          id: 'not an id',
          title: 'Read',
          estimatedFocusSessions: null,
          completedFocusSessions: -1,
          isDone: false,
          createdAt: 10,
          updatedAt: 10,
        },
      ],
    })

    expect(result.ok).toBe(false)
    if (!result.ok) {
      const paths = result.issues.map((issue) => issue.path)
      expect(paths).toContain('$.tasks[0].id')
      expect(paths).toContain('$.tasks[0].completedFocusSessions')
    }
  })
})

describe('integration with bundled content', () => {
  it('accepts every bundled Scripture passage', () => {
    const result = parseScriptureEntries({
      schemaVersion: SCHEMA_VERSION,
      entries: SCRIPTURE_PASSAGES,
    })
    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.value.entries).toHaveLength(SCRIPTURE_PASSAGES.length)
    }
  })

  it('keeps the artwork manifest aligned with the rendered catalog', () => {
    const result = parseArtworkManifest(DEFAULT_ARTWORK_MANIFEST)
    expect(result.ok).toBe(true)
    if (!result.ok) return

    expect(
      result.value.artworks.map(({ id, title, segmentCount }) => ({ id, title, segmentCount })),
    ).toEqual(
      ARTWORK_CATALOG.map(({ id, title, segmentCount }) => ({ id, title, segmentCount })),
    )
  })

  it('points at artwork sources that exist in the repository', () => {
    for (const artwork of DEFAULT_ARTWORK_MANIFEST.artworks) {
      expect(existsSync(join(REPO_ROOT, artwork.sourcePath)), artwork.sourcePath).toBe(true)
    }
  })

  it('starts from the same product defaults as the legacy contracts', () => {
    expect(DEFAULT_SETTINGS.durations).toEqual(DEFAULT_DURATIONS)
    expect(DEFAULT_SETTINGS.soundEnabled).toBe(LEGACY_DEFAULT_SETTINGS.soundEnabled)
    expect(DEFAULT_SETTINGS.breathingEnabled).toBe(LEGACY_DEFAULT_SETTINGS.breathingEnabled)
    expect(DEFAULT_SETTINGS.selectedArtworkId).toBe(LEGACY_DEFAULT_SETTINGS.selectedArtworkId)
    expect(DEFAULT_SETTINGS.wakeLockEnabled).toBe(LEGACY_DEFAULT_SETTINGS.wakeLockEnabled)
    expect(DEFAULT_BREATHING_PREFERENCES.phaseSeconds).toBe(DEFAULT_BREATHING.phaseSeconds)
    expect(DEFAULT_BREATHING_PREFERENCES.rounds).toBe(DEFAULT_BREATHING.rounds)
  })
})

describe('current app data', () => {
  it('accepts a focus and its break from one timer session (F-001)', () => {
    const durations = DEFAULT_DURATIONS
    let timer = reduceTimer(IDLE_TIMER_SESSION, 'start', 0, durations).timer
    timer = reduceTimer(timer, 'start', 0, durations).timer
    const focus = reduceTimer(timer, 'tick', timer.deadlineAt ?? 0, durations)
    const rest = reduceTimer(focus.timer, 'tick', focus.timer.deadlineAt ?? 0, durations)
    const sessions = [...rest.completions, ...focus.completions].map((event) => ({
      id: event.sessionId,
      kind: event.kind,
      outcome: 'completed' as const,
      startedAt: 0,
      endedAt: event.completedAt,
      plannedSeconds: 300,
      elapsedSeconds: 300,
      taskId: event.taskId,
      artworkId: null,
    }))

    expect(sessions.map((s) => s.kind)).toEqual(['shortBreak', 'focus'])
    expect(new Set(sessions.map((s) => s.id)).size).toBe(1)
    const result = parseCompletedSessions({ schemaVersion: SCHEMA_VERSION, sessions })
    expect(result.ok, JSON.stringify(result)).toBe(true)
  })

  it('accepts what the task list and settings panel can save (F-002)', () => {
    let tasks = addTask({ tasks: [], activeTaskId: null }, 'x'.repeat(201), 121)
    for (let i = 0; i < 500; i++) tasks = addTask(tasks, `task ${String(i)}`, null)
    // The edit form saves blank titles, and a clock rollback can move updatedAt back.
    tasks = updateTask(tasks, tasks.tasks[1]?.id ?? '', { title: '   ' })
    tasks = applyFocusCompletionToTasks(tasks, {
      kind: 'focus',
      sessionId: 'sess-1',
      completedAt: 0,
      taskId: tasks.tasks[2]?.id ?? '',
    })
    const durations = {
      focusMinutes: 1500,
      shortBreakMinutes: 150,
      longBreakMinutes: 150,
      focusSessionsPerJourney: 121,
    }

    const parsedTasks = parseTasks({ schemaVersion: SCHEMA_VERSION, ...tasks })
    expect(parsedTasks.ok, JSON.stringify(parsedTasks)).toBe(true)
    if (parsedTasks.ok) expect(parsedTasks.value.tasks).toEqual(tasks.tasks)

    const settings = parseSettings({
      schemaVersion: SCHEMA_VERSION,
      ...LEGACY_DEFAULT_SETTINGS,
      durations,
    })
    expect(settings.ok, JSON.stringify(settings)).toBe(true)

    const seconds = durations.focusMinutes * 60
    const history = parseCompletedSessions({
      schemaVersion: SCHEMA_VERSION,
      sessions: [
        {
          id: 'sess-1',
          kind: 'focus',
          outcome: 'completed',
          startedAt: 0,
          endedAt: seconds * 1000,
          plannedSeconds: seconds,
          elapsedSeconds: seconds,
          taskId: null,
          artworkId: null,
        },
      ],
    })
    expect(history.ok, JSON.stringify(history)).toBe(true)
  })

  it('passes the JSON Schema fixture check, which CI does not run on its own', () => {
    expect(() => execFileSync('node', ['tests/define-versioned-check.mjs'])).not.toThrow()
  })
})
