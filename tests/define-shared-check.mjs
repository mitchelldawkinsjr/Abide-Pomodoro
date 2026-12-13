#!/usr/bin/env node
/**
 * Contract check for the shared timer contracts (SEOS M0 / workstream C).
 *
 * Run with: node tests/define-shared-check.mjs
 *
 * Node 22.18+ / 23.6+ strips TypeScript types on import, so this script
 * exercises the real module rather than a copy. The JSON fixture is the
 * machine-readable contract snapshot; this script fails if the module and the
 * snapshot disagree, or if validation accepts/rejects the wrong values.
 */

import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import {
  COMPLETION_REASON_BY_PHASE,
  TIMER_COMPLETION_REASONS,
  TIMER_CONTRACT_ID,
  TIMER_CONTRACT_VERSION,
  TIMER_PHASE_IDS,
  TIMER_PHASES,
  TIMER_TRANSITION_CAUSES,
  canTransition,
  createIdleTimerState,
  isDeadlineReached,
  remainingMsAt,
  transitionTargets,
  validateTimerCompletion,
  validateTimerState,
  validateTimerTransitionEvent,
} from '../src/define-shared/timer.ts'

const here = path.dirname(fileURLToPath(import.meta.url))
const fixturePath = path.join(here, 'fixtures', 'define-shared', 'timer-contracts.json')
const contract = JSON.parse(readFileSync(fixturePath, 'utf8'))

const passed = []
const failed = []

function check(name, run) {
  try {
    run()
    passed.push(name)
    console.log(`PASS  ${name}`)
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    failed.push({ name, message })
    console.error(`FAIL  ${name}`)
    console.error(`      ${message}`)
  }
}

function assert(condition, message) {
  if (!condition) throw new Error(message)
}

function assertEqual(actual, expected, label) {
  if (!Object.is(actual, expected)) {
    throw new Error(
      `${label}: expected ${JSON.stringify(expected)}, received ${JSON.stringify(actual)}`,
    )
  }
}

function assertDeepEqual(actual, expected, label) {
  const actualJson = JSON.stringify(actual)
  const expectedJson = JSON.stringify(expected)
  if (actualJson !== expectedJson) {
    throw new Error(`${label}: expected ${expectedJson}, received ${actualJson}`)
  }
}

function sorted(values) {
  return [...values].sort()
}

function assertFailsWithPath(result, expectedPath, label) {
  assert(result.ok === false, `${label}: expected validation to fail but it passed`)
  const paths = result.errors.map((error) => error.path)
  assert(
    paths.includes(expectedPath),
    `${label}: expected error path "${expectedPath}", received [${paths.join(', ')}]`,
  )
}

// --- Snapshot identity -----------------------------------------------------

check('contract id and version match the fixture', () => {
  assertEqual(TIMER_CONTRACT_ID, contract.contractId, 'contractId')
  assertEqual(TIMER_CONTRACT_VERSION, contract.version, 'version')
})

check('all six required phases are declared in lifecycle order', () => {
  assertDeepEqual(
    [...TIMER_PHASE_IDS],
    contract.requiredPhases,
    'TIMER_PHASE_IDS should equal requiredPhases',
  )
  assertDeepEqual(
    contract.requiredPhases,
    ['idle', 'ready', 'focus', 'shortBreak', 'longBreak', 'paused'],
    'requiredPhases should name idle, ready, focus, shortBreak, longBreak, paused',
  )
})

check('phase descriptors match the fixture', () => {
  const fixtureIds = contract.phases.map((phase) => phase.id)
  assertDeepEqual(sorted(fixtureIds), sorted(TIMER_PHASE_IDS), 'phase ids')
  for (const expected of contract.phases) {
    const actual = TIMER_PHASES[expected.id]
    assert(actual !== undefined, `missing phase descriptor for "${expected.id}"`)
    assertDeepEqual(actual, expected, `phase descriptor ${expected.id}`)
  }
})

check('transition causes match the fixture', () => {
  assertDeepEqual(
    [...TIMER_TRANSITION_CAUSES],
    contract.transitionCauses,
    'TIMER_TRANSITION_CAUSES should equal transitionCauses',
  )
})

check('transition matrix matches the fixture exactly', () => {
  const expectedByKey = new Map()
  for (const rule of contract.transitions) {
    const key = `${rule.from}::${rule.cause}`
    assert(!expectedByKey.has(key), `duplicate fixture transition ${key}`)
    expectedByKey.set(key, rule.to)
  }

  for (const phaseId of TIMER_PHASE_IDS) {
    for (const cause of TIMER_TRANSITION_CAUSES) {
      const key = `${phaseId}::${cause}`
      const expected = expectedByKey.get(key) ?? []
      const actual = transitionTargets(phaseId, cause)
      assertDeepEqual(sorted(actual), sorted(expected), `transition ${key}`)
      expectedByKey.delete(key)
    }
  }

  assert(
    expectedByKey.size === 0,
    `fixture contains transitions not present in the module: ${[...expectedByKey.keys()].join(', ')}`,
  )
})

check('completion reasons map one-to-one onto running phases', () => {
  assertDeepEqual(
    [...TIMER_COMPLETION_REASONS],
    contract.completionReasons.map((entry) => entry.reason),
    'completion reason order',
  )
  assertEqual(
    new Set(TIMER_COMPLETION_REASONS).size,
    TIMER_COMPLETION_REASONS.length,
    'completion reasons must be unique',
  )
  for (const entry of contract.completionReasons) {
    assertEqual(
      COMPLETION_REASON_BY_PHASE[entry.completedPhaseId],
      entry.reason,
      `reason for ${entry.completedPhaseId}`,
    )
  }
  for (const phaseId of ['focus', 'shortBreak', 'longBreak']) {
    assert(
      TIMER_PHASES[phaseId].completionReason === COMPLETION_REASON_BY_PHASE[phaseId],
      `phase descriptor ${phaseId} must expose its completion reason`,
    )
  }
  for (const phaseId of ['idle', 'ready', 'paused']) {
    assertEqual(TIMER_PHASES[phaseId].completionReason, null, `reason for ${phaseId}`)
  }
})

// --- State validation ------------------------------------------------------

check('every phase has at least one valid state fixture', () => {
  const covered = new Set(contract.validStates.map((state) => state.phaseId))
  for (const phaseId of TIMER_PHASE_IDS) {
    assert(covered.has(phaseId), `no valid state fixture for "${phaseId}"`)
  }
})

check('valid states pass validation', () => {
  for (const state of contract.validStates) {
    const result = validateTimerState(state)
    assert(result.ok, `valid state for "${state.phaseId}" was rejected`)
  }
})

check('invalid states fail with the expected error path', () => {
  for (const entry of contract.invalidStates) {
    const result = validateTimerState(entry.state)
    assertFailsWithPath(result, entry.expectedErrorPath, entry.name)
  }
})

check('idle factory output is valid', () => {
  const idle = createIdleTimerState()
  const result = validateTimerState(idle)
  assert(result.ok, 'createIdleTimerState() produced an invalid state')
  assertEqual(idle.phaseId, 'idle', 'factory phase')
  assertEqual(idle.deadline.kind, 'none', 'factory deadline')
})

// --- Completion validation -------------------------------------------------

check('valid completions pass validation', () => {
  for (const completion of contract.validCompletions) {
    const result = validateTimerCompletion(completion)
    assert(result.ok, `valid completion "${completion.reason}" was rejected`)
    assertEqual(result.value.reason, completion.reason, 'reason round-trip')
  }
})

check('invalid completions fail with the expected error path', () => {
  for (const entry of contract.invalidCompletions) {
    const result = validateTimerCompletion(entry.completion)
    assertFailsWithPath(result, entry.expectedErrorPath, entry.name)
  }
})

// --- Transition validation -------------------------------------------------

check('valid transitions pass validation', () => {
  for (const transition of contract.validTransitions) {
    const result = validateTimerTransitionEvent(transition)
    assert(
      result.ok,
      `valid transition ${transition.fromPhaseId} -> ${transition.toPhaseId} (${transition.cause}) was rejected`,
    )
    assertEqual(result.value.cause, transition.cause, 'cause round-trip')
    assert(
      canTransition(transition.fromPhaseId, transition.cause, transition.toPhaseId),
      `canTransition should agree with fixture: ${transition.fromPhaseId} -> ${transition.toPhaseId}`,
    )
  }
})

check('invalid transitions fail with the expected error path', () => {
  for (const entry of contract.invalidTransitions) {
    const result = validateTimerTransitionEvent(entry.transition)
    assertFailsWithPath(result, entry.expectedErrorPath, entry.name)
  }
})

check('deadline-reached transitions require a completion reason', () => {
  const valid = contract.validTransitions.find((entry) => entry.cause === 'deadline-reached')
  assert(valid !== undefined, 'fixture needs a deadline-reached transition')
  const withoutCompletion = { ...valid, completion: null }
  const result = validateTimerTransitionEvent(withoutCompletion)
  assertFailsWithPath(
    result,
    'completion',
    'deadline-reached without a completion',
  )
})

check('non-completion transitions reject completion events', () => {
  const validCompletion = contract.validCompletions[0]
  const result = validateTimerTransitionEvent({
    type: 'timer/transition',
    cause: 'reset',
    fromPhaseId: 'focus',
    toPhaseId: 'idle',
    at: validCompletion.completedAt,
    sessionId: validCompletion.sessionId,
    fromDeadline: validCompletion.deadline,
    toDeadline: { kind: 'none' },
    completion: validCompletion,
  })
  assertFailsWithPath(result, 'completion', 'reset with completion')
})

// --- Deadline math ---------------------------------------------------------

check('deadline helpers match the fixture', () => {
  for (const entry of contract.deadlineCases) {
    assertEqual(
      remainingMsAt(entry.deadline, entry.nowMs),
      entry.remainingMs,
      `remainingMsAt for "${entry.name}"`,
    )
    assertEqual(
      isDeadlineReached(entry.deadline, entry.nowMs),
      entry.reached,
      `isDeadlineReached for "${entry.name}"`,
    )
  }
})

check('deadlines must be finite, non-negative and absolute', () => {
  const result = validateTimerState({
    ...contract.validStates.find((state) => state.phaseId === 'focus'),
    deadline: { kind: 'scheduled', epochMs: Number.NaN },
  })
  assertFailsWithPath(result, 'deadline.epochMs', 'NaN deadline')
})

// --- Summary ---------------------------------------------------------------

const total = passed.length + failed.length
console.log('')
console.log(`define-shared timer contract check: ${passed.length}/${total} passed`)
if (failed.length > 0) {
  console.error(`${failed.length} check(s) failed:`)
  for (const failure of failed) {
    console.error(`- ${failure.name}: ${failure.message}`)
  }
  process.exitCode = 1
}
