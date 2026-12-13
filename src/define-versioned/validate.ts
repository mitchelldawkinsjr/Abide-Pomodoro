import type {
  ArtworkJourneyProgressContract,
  ArtworkManifestContract,
  ArtworkManifestEntry,
  BreathingPreferencesContract,
  CompletedSession,
  CompletedSessionsContract,
  ContractDocument,
  ContractId,
  DurationPreferences,
  ScriptureEntriesContract,
  ScriptureEntry,
  ScriptureTheme,
  SessionKind,
  SessionOutcome,
  SettingsContract,
  TaskEntry,
  TasksContract,
} from './types'
import { SCHEMA_VERSION, SCRIPTURE_THEMES } from './types'
import { CONTRACT_VERSIONS } from './versions'

/** Machine-readable reason attached to every validation issue. */
export type IssueCode =
  | 'not_an_object'
  | 'missing_field'
  | 'unexpected_field'
  | 'invalid_type'
  | 'invalid_value'
  | 'out_of_range'
  | 'duplicate_id'
  | 'unresolved_reference'
  | 'unsupported_schema_version'

export interface ValidationIssue {
  /** JSON-path-like location, e.g. `$.tasks[0].title`. */
  path: string
  code: IssueCode
  message: string
}

export type ValidationResult<T> =
  | { ok: true; value: T }
  | { ok: false; issues: ValidationIssue[] }

const ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/
const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
const ASSET_PATH_PATTERN =
  /^(?:src\/components\/artwork|src\/assets\/artwork|public\/artwork)\/[A-Za-z0-9_-]+\.(?:tsx|svg)$/
const SEMVER_PATTERN = /^[0-9]+\.[0-9]+\.[0-9]+$/

const SESSION_KINDS = [
  'focus',
  'shortBreak',
  'longBreak',
] as const satisfies readonly SessionKind[]

const SESSION_OUTCOMES = [
  'completed',
  'skipped',
  'reset',
] as const satisfies readonly SessionOutcome[]

const SCRIPTURE_TRANSLATIONS = ['WEB'] as const

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function fieldPath(path: string, key: string): string {
  return `${path}.${key}`
}

function addIssue(
  issues: ValidationIssue[],
  path: string,
  code: IssueCode,
  message: string,
): void {
  issues.push({ path, code, message })
}

function rejectUnexpectedFields(
  record: Record<string, unknown>,
  allowed: readonly string[],
  path: string,
  issues: ValidationIssue[],
): void {
  for (const key of Object.keys(record)) {
    if (!allowed.includes(key)) {
      addIssue(
        issues,
        fieldPath(path, key),
        'unexpected_field',
        `"${key}" is not part of this contract version`,
      )
    }
  }
}

function readVersion(
  record: Record<string, unknown>,
  contractId: ContractId,
  issues: ValidationIssue[],
): void {
  const supported = CONTRACT_VERSIONS[contractId]
  if (!('schemaVersion' in record)) {
    addIssue(
      issues,
      '$.schemaVersion',
      'missing_field',
      `"schemaVersion" is required; supported version is ${String(supported)}`,
    )
    return
  }

  const value = record.schemaVersion
  if (typeof value !== 'number' || !Number.isInteger(value)) {
    addIssue(
      issues,
      '$.schemaVersion',
      'invalid_type',
      `"schemaVersion" must be an integer; supported version is ${String(supported)}`,
    )
    return
  }

  if (value !== supported) {
    addIssue(
      issues,
      '$.schemaVersion',
      'unsupported_schema_version',
      `contract "${contractId}" supports schemaVersion ${String(supported)}; received ${String(value)}. Migrate the document before reading it.`,
    )
  }
}

interface NumberBounds {
  min?: number
  max?: number
  integer?: boolean
}

function readNumberField(
  record: Record<string, unknown>,
  key: string,
  path: string,
  issues: ValidationIssue[],
  bounds: NumberBounds = {},
): number | null {
  if (!(key in record)) {
    addIssue(issues, path, 'missing_field', `"${key}" is required`)
    return null
  }

  const value = record[key]
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    addIssue(issues, path, 'invalid_type', `"${key}" must be a finite number`)
    return null
  }

  if (bounds.integer === true && !Number.isInteger(value)) {
    addIssue(issues, path, 'invalid_type', `"${key}" must be an integer`)
    return null
  }

  if (bounds.min !== undefined && value < bounds.min) {
    addIssue(
      issues,
      path,
      'out_of_range',
      `"${key}" must be >= ${String(bounds.min)}; received ${String(value)}`,
    )
    return null
  }

  if (bounds.max !== undefined && value > bounds.max) {
    addIssue(
      issues,
      path,
      'out_of_range',
      `"${key}" must be <= ${String(bounds.max)}; received ${String(value)}`,
    )
    return null
  }

  return value
}

/**
 * Reads `number | null`; returns `undefined` when the field is missing or
 * invalid so callers can distinguish "null is valid" from "rejected".
 */
function readNullableNumberField(
  record: Record<string, unknown>,
  key: string,
  path: string,
  issues: ValidationIssue[],
  bounds: NumberBounds = {},
): number | null | undefined {
  if (!(key in record)) {
    addIssue(issues, path, 'missing_field', `"${key}" is required (use null when unset)`)
    return undefined
  }

  if (record[key] === null) return null

  const value = record[key]
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    addIssue(issues, path, 'invalid_type', `"${key}" must be a number or null`)
    return undefined
  }

  if (bounds.integer === true && !Number.isInteger(value)) {
    addIssue(issues, path, 'invalid_type', `"${key}" must be an integer or null`)
    return undefined
  }

  if (bounds.min !== undefined && value < bounds.min) {
    addIssue(
      issues,
      path,
      'out_of_range',
      `"${key}" must be >= ${String(bounds.min)}; received ${String(value)}`,
    )
    return undefined
  }

  if (bounds.max !== undefined && value > bounds.max) {
    addIssue(
      issues,
      path,
      'out_of_range',
      `"${key}" must be <= ${String(bounds.max)}; received ${String(value)}`,
    )
    return undefined
  }

  return value
}

interface StringBounds {
  minLength?: number
  maxLength?: number
  pattern?: RegExp
  patternHint?: string
  /** Reject strings that are empty after trimming. */
  nonBlank?: boolean
}

function readStringField(
  record: Record<string, unknown>,
  key: string,
  path: string,
  issues: ValidationIssue[],
  bounds: StringBounds = {},
): string | null {
  if (!(key in record)) {
    addIssue(issues, path, 'missing_field', `"${key}" is required`)
    return null
  }

  const value = record[key]
  if (typeof value !== 'string') {
    addIssue(issues, path, 'invalid_type', `"${key}" must be a string`)
    return null
  }

  if (bounds.minLength !== undefined && value.length < bounds.minLength) {
    addIssue(
      issues,
      path,
      'invalid_value',
      `"${key}" must be at least ${String(bounds.minLength)} characters`,
    )
    return null
  }

  if (bounds.maxLength !== undefined && value.length > bounds.maxLength) {
    addIssue(
      issues,
      path,
      'out_of_range',
      `"${key}" must be at most ${String(bounds.maxLength)} characters`,
    )
    return null
  }

  if (bounds.nonBlank === true && value.trim().length === 0) {
    addIssue(issues, path, 'invalid_value', `"${key}" must contain visible characters`)
    return null
  }

  if (bounds.pattern !== undefined && !bounds.pattern.test(value)) {
    addIssue(
      issues,
      path,
      'invalid_value',
      `"${key}" must match ${bounds.patternHint ?? String(bounds.pattern)}`,
    )
    return null
  }

  return value
}

/** Reads `string | null`; returns `undefined` when missing or invalid. */
function readNullableStringField(
  record: Record<string, unknown>,
  key: string,
  path: string,
  issues: ValidationIssue[],
  bounds: StringBounds = {},
): string | null | undefined {
  if (!(key in record)) {
    addIssue(issues, path, 'missing_field', `"${key}" is required (use null when unset)`)
    return undefined
  }

  if (record[key] === null) return null

  const value = record[key]
  if (typeof value !== 'string') {
    addIssue(issues, path, 'invalid_type', `"${key}" must be a string or null`)
    return undefined
  }

  if (bounds.maxLength !== undefined && value.length > bounds.maxLength) {
    addIssue(
      issues,
      path,
      'out_of_range',
      `"${key}" must be at most ${String(bounds.maxLength)} characters`,
    )
    return undefined
  }

  if (bounds.pattern !== undefined && !bounds.pattern.test(value)) {
    addIssue(
      issues,
      path,
      'invalid_value',
      `"${key}" must match ${bounds.patternHint ?? String(bounds.pattern)}`,
    )
    return undefined
  }

  return value
}

function readBooleanField(
  record: Record<string, unknown>,
  key: string,
  path: string,
  issues: ValidationIssue[],
): boolean | null {
  if (!(key in record)) {
    addIssue(issues, path, 'missing_field', `"${key}" is required`)
    return null
  }

  const value = record[key]
  if (typeof value !== 'boolean') {
    addIssue(issues, path, 'invalid_type', `"${key}" must be a boolean`)
    return null
  }

  return value
}

function readObjectField(
  record: Record<string, unknown>,
  key: string,
  path: string,
  issues: ValidationIssue[],
): Record<string, unknown> | null {
  if (!(key in record)) {
    addIssue(issues, path, 'missing_field', `"${key}" is required`)
    return null
  }

  const value = record[key]
  if (!isRecord(value)) {
    addIssue(issues, path, 'invalid_type', `"${key}" must be a JSON object`)
    return null
  }

  return value
}

function readArrayField(
  record: Record<string, unknown>,
  key: string,
  path: string,
  issues: ValidationIssue[],
  bounds: { minItems?: number; maxItems?: number } = {},
): unknown[] | null {
  if (!(key in record)) {
    addIssue(issues, path, 'missing_field', `"${key}" is required`)
    return null
  }

  const value = record[key]
  if (!Array.isArray(value)) {
    addIssue(issues, path, 'invalid_type', `"${key}" must be an array`)
    return null
  }

  if (bounds.minItems !== undefined && value.length < bounds.minItems) {
    addIssue(
      issues,
      path,
      'invalid_value',
      `"${key}" must contain at least ${String(bounds.minItems)} item(s)`,
    )
    return null
  }

  if (bounds.maxItems !== undefined && value.length > bounds.maxItems) {
    addIssue(
      issues,
      path,
      'out_of_range',
      `"${key}" must contain at most ${String(bounds.maxItems)} item(s)`,
    )
    return null
  }

  return value as unknown[]
}

function readEnumField<T extends string>(
  record: Record<string, unknown>,
  key: string,
  path: string,
  issues: ValidationIssue[],
  allowed: readonly T[],
): T | null {
  if (!(key in record)) {
    addIssue(issues, path, 'missing_field', `"${key}" is required`)
    return null
  }

  const value = record[key]
  if (typeof value !== 'string' || !allowed.includes(value as T)) {
    addIssue(
      issues,
      path,
      'invalid_value',
      `"${key}" must be one of: ${allowed.join(', ')}`,
    )
    return null
  }

  return value as T
}

function duplicateIds(
  values: readonly { id: string }[],
  path: string,
  issues: ValidationIssue[],
): void {
  const seen = new Set<string>()
  for (const value of values) {
    if (seen.has(value.id)) {
      addIssue(
        issues,
        path,
        'duplicate_id',
        `id "${value.id}" appears more than once`,
      )
    }
    seen.add(value.id)
  }
}

// --- Settings -------------------------------------------------------------

const DURATION_FIELDS = [
  'focusMinutes',
  'shortBreakMinutes',
  'longBreakMinutes',
  'focusSessionsPerJourney',
] as const

const SETTINGS_FIELDS = [
  'schemaVersion',
  'durations',
  'soundEnabled',
  'breathingEnabled',
  'selectedArtworkId',
  'wakeLockEnabled',
] as const

function parseDurations(
  input: Record<string, unknown>,
  path: string,
  issues: ValidationIssue[],
): DurationPreferences | null {
  rejectUnexpectedFields(input, DURATION_FIELDS, path, issues)

  const focusMinutes = readNumberField(input, 'focusMinutes', fieldPath(path, 'focusMinutes'), issues, {
    integer: true,
    min: 1,
    max: 120,
  })
  const shortBreakMinutes = readNumberField(
    input,
    'shortBreakMinutes',
    fieldPath(path, 'shortBreakMinutes'),
    issues,
    { integer: true, min: 1, max: 120 },
  )
  const longBreakMinutes = readNumberField(
    input,
    'longBreakMinutes',
    fieldPath(path, 'longBreakMinutes'),
    issues,
    { integer: true, min: 1, max: 120 },
  )
  const focusSessionsPerJourney = readNumberField(
    input,
    'focusSessionsPerJourney',
    fieldPath(path, 'focusSessionsPerJourney'),
    issues,
    { integer: true, min: 1, max: 120 },
  )

  if (
    focusMinutes === null ||
    shortBreakMinutes === null ||
    longBreakMinutes === null ||
    focusSessionsPerJourney === null
  ) {
    return null
  }

  return {
    focusMinutes,
    shortBreakMinutes,
    longBreakMinutes,
    focusSessionsPerJourney,
  }
}

export function parseSettings(input: unknown): ValidationResult<SettingsContract> {
  const issues: ValidationIssue[] = []
  if (!isRecord(input)) {
    addIssue(issues, '$', 'not_an_object', 'settings document must be a JSON object')
    return { ok: false, issues }
  }

  readVersion(input, 'settings', issues)
  rejectUnexpectedFields(input, SETTINGS_FIELDS, '$', issues)

  const durationsRecord = readObjectField(input, 'durations', '$.durations', issues)
  const durations = durationsRecord ? parseDurations(durationsRecord, '$.durations', issues) : null
  const soundEnabled = readBooleanField(input, 'soundEnabled', '$.soundEnabled', issues)
  const breathingEnabled = readBooleanField(
    input,
    'breathingEnabled',
    '$.breathingEnabled',
    issues,
  )
  const selectedArtworkId = readStringField(
    input,
    'selectedArtworkId',
    '$.selectedArtworkId',
    issues,
    { minLength: 1, maxLength: 64, pattern: SLUG_PATTERN, patternHint: 'a lowercase slug' },
  )
  const wakeLockEnabled = readBooleanField(
    input,
    'wakeLockEnabled',
    '$.wakeLockEnabled',
    issues,
  )

  if (
    issues.length > 0 ||
    durations === null ||
    soundEnabled === null ||
    breathingEnabled === null ||
    selectedArtworkId === null ||
    wakeLockEnabled === null
  ) {
    return { ok: false, issues }
  }

  return {
    ok: true,
    value: {
      schemaVersion: SCHEMA_VERSION,
      durations,
      soundEnabled,
      breathingEnabled,
      selectedArtworkId,
      wakeLockEnabled,
    },
  }
}

// --- Tasks ----------------------------------------------------------------

const TASK_FIELDS = [
  'id',
  'title',
  'estimatedFocusSessions',
  'completedFocusSessions',
  'isDone',
  'createdAt',
  'updatedAt',
] as const

const TASKS_FIELDS = ['schemaVersion', 'tasks', 'activeTaskId'] as const

function parseTaskEntry(
  input: unknown,
  path: string,
  issues: ValidationIssue[],
): TaskEntry | null {
  if (!isRecord(input)) {
    addIssue(issues, path, 'not_an_object', 'task entry must be a JSON object')
    return null
  }

  rejectUnexpectedFields(input, TASK_FIELDS, path, issues)

  const id = readStringField(input, 'id', fieldPath(path, 'id'), issues, {
    minLength: 1,
    maxLength: 64,
    pattern: ID_PATTERN,
    patternHint: 'letters, digits, "_" or "-" (max 64)',
  })
  const title = readStringField(input, 'title', fieldPath(path, 'title'), issues, {
    minLength: 1,
    maxLength: 200,
    nonBlank: true,
  })
  const estimatedFocusSessions = readNullableNumberField(
    input,
    'estimatedFocusSessions',
    fieldPath(path, 'estimatedFocusSessions'),
    issues,
    { integer: true, min: 1, max: 120 },
  )
  const completedFocusSessions = readNumberField(
    input,
    'completedFocusSessions',
    fieldPath(path, 'completedFocusSessions'),
    issues,
    { integer: true, min: 0, max: 10000 },
  )
  const isDone = readBooleanField(input, 'isDone', fieldPath(path, 'isDone'), issues)
  const createdAt = readNumberField(input, 'createdAt', fieldPath(path, 'createdAt'), issues, {
    integer: true,
    min: 0,
  })
  const updatedAt = readNumberField(input, 'updatedAt', fieldPath(path, 'updatedAt'), issues, {
    integer: true,
    min: 0,
  })

  if (createdAt !== null && updatedAt !== null && updatedAt < createdAt) {
    addIssue(
      issues,
      fieldPath(path, 'updatedAt'),
      'out_of_range',
      '"updatedAt" must be >= "createdAt"',
    )
  }

  if (
    id === null ||
    title === null ||
    estimatedFocusSessions === undefined ||
    completedFocusSessions === null ||
    isDone === null ||
    createdAt === null ||
    updatedAt === null
  ) {
    return null
  }

  return {
    id,
    title,
    estimatedFocusSessions,
    completedFocusSessions,
    isDone,
    createdAt,
    updatedAt,
  }
}

export function parseTasks(input: unknown): ValidationResult<TasksContract> {
  const issues: ValidationIssue[] = []
  if (!isRecord(input)) {
    addIssue(issues, '$', 'not_an_object', 'tasks document must be a JSON object')
    return { ok: false, issues }
  }

  readVersion(input, 'tasks', issues)
  rejectUnexpectedFields(input, TASKS_FIELDS, '$', issues)

  const taskValues = readArrayField(input, 'tasks', '$.tasks', issues, { maxItems: 500 })
  const tasks: TaskEntry[] = []
  if (taskValues !== null) {
    taskValues.forEach((value, index) => {
      const entry = parseTaskEntry(value, `$.tasks[${String(index)}]`, issues)
      if (entry !== null) tasks.push(entry)
    })
    duplicateIds(tasks, '$.tasks', issues)
  }

  const activeTaskId = readNullableStringField(
    input,
    'activeTaskId',
    '$.activeTaskId',
    issues,
    { maxLength: 64, pattern: ID_PATTERN, patternHint: 'a task id' },
  )

  if (
    activeTaskId !== null &&
    activeTaskId !== undefined &&
    !tasks.some((task) => task.id === activeTaskId)
  ) {
    addIssue(
      issues,
      '$.activeTaskId',
      'unresolved_reference',
      `active task "${activeTaskId}" is not present in "tasks"`,
    )
  }

  if (issues.length > 0 || taskValues === null || activeTaskId === undefined) {
    return { ok: false, issues }
  }

  return {
    ok: true,
    value: { schemaVersion: SCHEMA_VERSION, tasks, activeTaskId },
  }
}

// --- Completed sessions ---------------------------------------------------

const SESSION_FIELDS = [
  'id',
  'kind',
  'outcome',
  'startedAt',
  'endedAt',
  'plannedSeconds',
  'elapsedSeconds',
  'taskId',
  'artworkId',
] as const

const COMPLETED_SESSIONS_FIELDS = ['schemaVersion', 'sessions'] as const

function parseCompletedSession(
  input: unknown,
  path: string,
  issues: ValidationIssue[],
): CompletedSession | null {
  if (!isRecord(input)) {
    addIssue(issues, path, 'not_an_object', 'session entry must be a JSON object')
    return null
  }

  rejectUnexpectedFields(input, SESSION_FIELDS, path, issues)

  const id = readStringField(input, 'id', fieldPath(path, 'id'), issues, {
    minLength: 1,
    maxLength: 64,
    pattern: ID_PATTERN,
    patternHint: 'letters, digits, "_" or "-" (max 64)',
  })
  const kind = readEnumField(input, 'kind', fieldPath(path, 'kind'), issues, SESSION_KINDS)
  const outcome = readEnumField(
    input,
    'outcome',
    fieldPath(path, 'outcome'),
    issues,
    SESSION_OUTCOMES,
  )
  const startedAt = readNumberField(input, 'startedAt', fieldPath(path, 'startedAt'), issues, {
    integer: true,
    min: 0,
  })
  const endedAt = readNumberField(input, 'endedAt', fieldPath(path, 'endedAt'), issues, {
    integer: true,
    min: 0,
  })
  const plannedSeconds = readNumberField(
    input,
    'plannedSeconds',
    fieldPath(path, 'plannedSeconds'),
    issues,
    { integer: true, min: 1, max: 86400 },
  )
  const elapsedSeconds = readNumberField(
    input,
    'elapsedSeconds',
    fieldPath(path, 'elapsedSeconds'),
    issues,
    { integer: true, min: 0, max: 86400 },
  )
  const taskId = readNullableStringField(input, 'taskId', fieldPath(path, 'taskId'), issues, {
    maxLength: 64,
    pattern: ID_PATTERN,
    patternHint: 'a task id',
  })
  const artworkId = readNullableStringField(
    input,
    'artworkId',
    fieldPath(path, 'artworkId'),
    issues,
    { maxLength: 64, pattern: SLUG_PATTERN, patternHint: 'an artwork slug' },
  )

  if (startedAt !== null && endedAt !== null && endedAt < startedAt) {
    addIssue(
      issues,
      fieldPath(path, 'endedAt'),
      'out_of_range',
      '"endedAt" must be >= "startedAt"',
    )
  }

  if (plannedSeconds !== null && elapsedSeconds !== null && elapsedSeconds > plannedSeconds) {
    addIssue(
      issues,
      fieldPath(path, 'elapsedSeconds'),
      'out_of_range',
      '"elapsedSeconds" must be <= "plannedSeconds"',
    )
  }

  if (
    id === null ||
    kind === null ||
    outcome === null ||
    startedAt === null ||
    endedAt === null ||
    plannedSeconds === null ||
    elapsedSeconds === null ||
    taskId === undefined ||
    artworkId === undefined
  ) {
    return null
  }

  return {
    id,
    kind,
    outcome,
    startedAt,
    endedAt,
    plannedSeconds,
    elapsedSeconds,
    taskId,
    artworkId,
  }
}

export function parseCompletedSessions(
  input: unknown,
): ValidationResult<CompletedSessionsContract> {
  const issues: ValidationIssue[] = []
  if (!isRecord(input)) {
    addIssue(issues, '$', 'not_an_object', 'completed sessions document must be a JSON object')
    return { ok: false, issues }
  }

  readVersion(input, 'completedSessions', issues)
  rejectUnexpectedFields(input, COMPLETED_SESSIONS_FIELDS, '$', issues)

  const sessionValues = readArrayField(input, 'sessions', '$.sessions', issues, {
    maxItems: 5000,
  })
  const sessions: CompletedSession[] = []
  if (sessionValues !== null) {
    sessionValues.forEach((value, index) => {
      const session = parseCompletedSession(value, `$.sessions[${String(index)}]`, issues)
      if (session !== null) sessions.push(session)
    })
    duplicateIds(sessions, '$.sessions', issues)
  }

  if (issues.length > 0 || sessionValues === null) {
    return { ok: false, issues }
  }

  return { ok: true, value: { schemaVersion: SCHEMA_VERSION, sessions } }
}

// --- Scripture entries ----------------------------------------------------

const SCRIPTURE_ENTRY_FIELDS = [
  'id',
  'reference',
  'text',
  'theme',
  'translation',
] as const

const SCRIPTURE_ENTRIES_FIELDS = ['schemaVersion', 'entries'] as const

function parseScriptureEntry(
  input: unknown,
  path: string,
  issues: ValidationIssue[],
): ScriptureEntry | null {
  if (!isRecord(input)) {
    addIssue(issues, path, 'not_an_object', 'Scripture entry must be a JSON object')
    return null
  }

  rejectUnexpectedFields(input, SCRIPTURE_ENTRY_FIELDS, path, issues)

  const id = readStringField(input, 'id', fieldPath(path, 'id'), issues, {
    minLength: 1,
    maxLength: 64,
    pattern: SLUG_PATTERN,
    patternHint: 'a lowercase slug like "col-3-23"',
  })
  const reference = readStringField(
    input,
    'reference',
    fieldPath(path, 'reference'),
    issues,
    { minLength: 1, maxLength: 100, nonBlank: true },
  )
  const text = readStringField(input, 'text', fieldPath(path, 'text'), issues, {
    minLength: 1,
    maxLength: 2000,
    nonBlank: true,
  })
  const theme = readEnumField<ScriptureTheme>(
    input,
    'theme',
    fieldPath(path, 'theme'),
    issues,
    SCRIPTURE_THEMES,
  )
  const translation = readEnumField(
    input,
    'translation',
    fieldPath(path, 'translation'),
    issues,
    SCRIPTURE_TRANSLATIONS,
  )

  if (
    id === null ||
    reference === null ||
    text === null ||
    theme === null ||
    translation === null
  ) {
    return null
  }

  return { id, reference, text, theme, translation }
}

export function parseScriptureEntries(
  input: unknown,
): ValidationResult<ScriptureEntriesContract> {
  const issues: ValidationIssue[] = []
  if (!isRecord(input)) {
    addIssue(issues, '$', 'not_an_object', 'Scripture entries document must be a JSON object')
    return { ok: false, issues }
  }

  readVersion(input, 'scriptureEntries', issues)
  rejectUnexpectedFields(input, SCRIPTURE_ENTRIES_FIELDS, '$', issues)

  const entryValues = readArrayField(input, 'entries', '$.entries', issues, {
    minItems: 1,
    maxItems: 500,
  })
  const entries: ScriptureEntry[] = []
  if (entryValues !== null) {
    entryValues.forEach((value, index) => {
      const entry = parseScriptureEntry(value, `$.entries[${String(index)}]`, issues)
      if (entry !== null) entries.push(entry)
    })
    duplicateIds(entries, '$.entries', issues)
  }

  if (issues.length > 0 || entryValues === null) {
    return { ok: false, issues }
  }

  return { ok: true, value: { schemaVersion: SCHEMA_VERSION, entries } }
}

// --- Breathing preferences ------------------------------------------------

const BREATHING_FIELDS = ['schemaVersion', 'phaseSeconds', 'rounds'] as const

export function parseBreathingPreferences(
  input: unknown,
): ValidationResult<BreathingPreferencesContract> {
  const issues: ValidationIssue[] = []
  if (!isRecord(input)) {
    addIssue(issues, '$', 'not_an_object', 'breathing preferences must be a JSON object')
    return { ok: false, issues }
  }

  readVersion(input, 'breathingPreferences', issues)
  rejectUnexpectedFields(input, BREATHING_FIELDS, '$', issues)

  const phaseSeconds = readNumberField(input, 'phaseSeconds', '$.phaseSeconds', issues, {
    integer: true,
    min: 2,
    max: 30,
  })
  const rounds = readNumberField(input, 'rounds', '$.rounds', issues, {
    integer: true,
    min: 1,
    max: 20,
  })

  if (issues.length > 0 || phaseSeconds === null || rounds === null) {
    return { ok: false, issues }
  }

  return { ok: true, value: { schemaVersion: SCHEMA_VERSION, phaseSeconds, rounds } }
}

// --- Artwork manifest -----------------------------------------------------

const ARTWORK_MANIFEST_ENTRY_FIELDS = [
  'id',
  'title',
  'segmentCount',
  'sourcePath',
  'credit',
] as const

const ARTWORK_MANIFEST_FIELDS = [
  'schemaVersion',
  'manifestVersion',
  'artworks',
] as const

function parseArtworkManifestEntry(
  input: unknown,
  path: string,
  issues: ValidationIssue[],
): ArtworkManifestEntry | null {
  if (!isRecord(input)) {
    addIssue(issues, path, 'not_an_object', 'artwork entry must be a JSON object')
    return null
  }

  rejectUnexpectedFields(input, ARTWORK_MANIFEST_ENTRY_FIELDS, path, issues)

  const id = readStringField(input, 'id', fieldPath(path, 'id'), issues, {
    minLength: 1,
    maxLength: 64,
    pattern: SLUG_PATTERN,
    patternHint: 'a lowercase slug',
  })
  const title = readStringField(input, 'title', fieldPath(path, 'title'), issues, {
    minLength: 1,
    maxLength: 120,
    nonBlank: true,
  })
  const segmentCount = readNumberField(
    input,
    'segmentCount',
    fieldPath(path, 'segmentCount'),
    issues,
    { integer: true, min: 1, max: 12 },
  )
  const sourcePath = readStringField(
    input,
    'sourcePath',
    fieldPath(path, 'sourcePath'),
    issues,
    {
      minLength: 1,
      maxLength: 200,
      pattern: ASSET_PATH_PATTERN,
      patternHint:
        'a repo-relative artwork source under src/components/artwork, src/assets/artwork, or public/artwork',
    },
  )
  const credit = readStringField(input, 'credit', fieldPath(path, 'credit'), issues, {
    minLength: 1,
    maxLength: 120,
    nonBlank: true,
  })

  if (
    id === null ||
    title === null ||
    segmentCount === null ||
    sourcePath === null ||
    credit === null
  ) {
    return null
  }

  return { id, title, segmentCount, sourcePath, credit }
}

export function parseArtworkManifest(
  input: unknown,
): ValidationResult<ArtworkManifestContract> {
  const issues: ValidationIssue[] = []
  if (!isRecord(input)) {
    addIssue(issues, '$', 'not_an_object', 'artwork manifest must be a JSON object')
    return { ok: false, issues }
  }

  readVersion(input, 'artworkManifest', issues)
  rejectUnexpectedFields(input, ARTWORK_MANIFEST_FIELDS, '$', issues)

  const manifestVersion = readStringField(
    input,
    'manifestVersion',
    '$.manifestVersion',
    issues,
    { minLength: 5, maxLength: 20, pattern: SEMVER_PATTERN, patternHint: 'semantic version "1.0.0"' },
  )
  const artworkValues = readArrayField(input, 'artworks', '$.artworks', issues, {
    minItems: 1,
    maxItems: 50,
  })
  const artworks: ArtworkManifestEntry[] = []
  if (artworkValues !== null) {
    artworkValues.forEach((value, index) => {
      const entry = parseArtworkManifestEntry(value, `$.artworks[${String(index)}]`, issues)
      if (entry !== null) artworks.push(entry)
    })
    duplicateIds(artworks, '$.artworks', issues)
  }

  if (issues.length > 0 || manifestVersion === null || artworkValues === null) {
    return { ok: false, issues }
  }

  return {
    ok: true,
    value: { schemaVersion: SCHEMA_VERSION, manifestVersion, artworks },
  }
}

// --- Artwork journey progress --------------------------------------------

const ARTWORK_PROGRESS_FIELDS = [
  'schemaVersion',
  'artworkId',
  'earnedSegments',
  'pendingSegments',
] as const

export function parseArtworkJourneyProgress(
  input: unknown,
): ValidationResult<ArtworkJourneyProgressContract> {
  const issues: ValidationIssue[] = []
  if (!isRecord(input)) {
    addIssue(issues, '$', 'not_an_object', 'artwork journey progress must be a JSON object')
    return { ok: false, issues }
  }

  readVersion(input, 'artworkJourneyProgress', issues)
  rejectUnexpectedFields(input, ARTWORK_PROGRESS_FIELDS, '$', issues)

  const artworkId = readStringField(input, 'artworkId', '$.artworkId', issues, {
    minLength: 1,
    maxLength: 64,
    pattern: SLUG_PATTERN,
    patternHint: 'an artwork slug',
  })
  const earnedSegments = readNumberField(
    input,
    'earnedSegments',
    '$.earnedSegments',
    issues,
    { integer: true, min: 0, max: 64 },
  )
  const pendingSegments = readNumberField(
    input,
    'pendingSegments',
    '$.pendingSegments',
    issues,
    { integer: true, min: 0, max: 64 },
  )

  if (
    issues.length > 0 ||
    artworkId === null ||
    earnedSegments === null ||
    pendingSegments === null
  ) {
    return { ok: false, issues }
  }

  return {
    ok: true,
    value: { schemaVersion: SCHEMA_VERSION, artworkId, earnedSegments, pendingSegments },
  }
}

// --- Dispatch -------------------------------------------------------------

const CONTRACT_PARSERS: {
  [K in ContractId]: (input: unknown) => ValidationResult<ContractDocument<K>>
} = {
  settings: parseSettings,
  tasks: parseTasks,
  completedSessions: parseCompletedSessions,
  scriptureEntries: parseScriptureEntries,
  breathingPreferences: parseBreathingPreferences,
  artworkManifest: parseArtworkManifest,
  artworkJourneyProgress: parseArtworkJourneyProgress,
}

/** Validates an unknown document against the contract identified by `id`. */
export function parseContract<K extends ContractId>(
  id: K,
  input: unknown,
): ValidationResult<ContractDocument<K>> {
  return CONTRACT_PARSERS[id](input)
}
