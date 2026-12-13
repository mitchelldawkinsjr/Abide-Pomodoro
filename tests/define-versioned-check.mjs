#!/usr/bin/env node
/**
 * Dependency-free contract check for the M0 versioned data contracts.
 *
 * Validates every fixture in tests/fixtures/define-versioned against its
 * published JSON Schema (draft 2020-12 subset), then verifies versioning
 * invariants and documentation coverage. Runtime behavior (issue codes,
 * cross-field rules) is covered by src/define-versioned/contracts.test.ts.
 *
 * Usage: node tests/define-versioned-check.mjs
 */

import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const REPO_ROOT = fileURLToPath(new URL('..', import.meta.url))
const SCHEMA_DIR = join(REPO_ROOT, 'src', 'define-versioned', 'schemas')
const FIXTURES_DIR = join(REPO_ROOT, 'tests', 'fixtures', 'define-versioned')
const CASES_PATH = join(FIXTURES_DIR, 'cases.json')
const DOC_PATH = join(REPO_ROOT, 'docs', 'contracts', 'DEFINE-VERSIONED.md')
const EXPECTED_CONTRACTS = [
  'settings',
  'tasks',
  'completedSessions',
  'scriptureEntries',
  'breathingPreferences',
  'artworkManifest',
  'artworkJourneyProgress',
]

const failures = []
let checks = 0

function check(condition, message) {
  checks += 1
  if (!condition) failures.push(message)
}

function equal(actual, expected, message) {
  check(
    actual === expected,
    `${message}: expected ${JSON.stringify(expected)}, received ${JSON.stringify(actual)}`,
  )
}

function isObject(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function matchesType(value, type) {
  switch (type) {
    case 'object':
      return isObject(value)
    case 'array':
      return Array.isArray(value)
    case 'integer':
      return typeof value === 'number' && Number.isInteger(value)
    case 'number':
      return typeof value === 'number' && Number.isFinite(value)
    case 'string':
      return typeof value === 'string'
    case 'boolean':
      return typeof value === 'boolean'
    case 'null':
      return value === null
    default:
      return false
  }
}

/** Validates a JSON value against the JSON Schema subset used by this module. */
function validate(value, schema, path, errors) {
  if ('const' in schema && value !== schema.const) {
    errors.push(`${path}: expected const ${JSON.stringify(schema.const)}, received ${JSON.stringify(value)}`)
  }

  if ('enum' in schema && !schema.enum.some((allowed) => allowed === value)) {
    errors.push(`${path}: expected one of ${JSON.stringify(schema.enum)}, received ${JSON.stringify(value)}`)
  }

  if ('type' in schema) {
    const types = Array.isArray(schema.type) ? schema.type : [schema.type]
    if (!types.some((type) => matchesType(value, type))) {
      errors.push(`${path}: expected type ${types.join('|')}, received ${typeof value}`)
      return errors
    }
  }

  if (typeof value === 'number') {
    if (typeof schema.minimum === 'number' && value < schema.minimum) {
      errors.push(`${path}: ${value} is below minimum ${schema.minimum}`)
    }
    if (typeof schema.maximum === 'number' && value > schema.maximum) {
      errors.push(`${path}: ${value} is above maximum ${schema.maximum}`)
    }
  }

  if (typeof value === 'string') {
    if (typeof schema.minLength === 'number' && value.length < schema.minLength) {
      errors.push(`${path}: string is shorter than minLength ${schema.minLength}`)
    }
    if (typeof schema.maxLength === 'number' && value.length > schema.maxLength) {
      errors.push(`${path}: string is longer than maxLength ${schema.maxLength}`)
    }
    if (typeof schema.pattern === 'string') {
      let pattern
      try {
        pattern = new RegExp(schema.pattern)
      } catch {
        errors.push(`${path}: schema has an invalid pattern ${JSON.stringify(schema.pattern)}`)
        return errors
      }
      if (!pattern.test(value)) {
        errors.push(`${path}: ${JSON.stringify(value)} does not match ${schema.pattern}`)
      }
    }
  }

  if (Array.isArray(value)) {
    if (typeof schema.minItems === 'number' && value.length < schema.minItems) {
      errors.push(`${path}: expected at least ${schema.minItems} item(s), received ${value.length}`)
    }
    if (typeof schema.maxItems === 'number' && value.length > schema.maxItems) {
      errors.push(`${path}: expected at most ${schema.maxItems} item(s), received ${value.length}`)
    }
    if (isObject(schema.items)) {
      value.forEach((item, index) => validate(item, schema.items, `${path}[${index}]`, errors))
    }
  }

  if (isObject(value)) {
    for (const required of schema.required ?? []) {
      if (!(required in value)) {
        errors.push(`${path}: missing required field "${required}"`)
      }
    }
    const properties = schema.properties ?? {}
    for (const [key, propertySchema] of Object.entries(properties)) {
      if (key in value) {
        validate(value[key], propertySchema, `${path}.${key}`, errors)
      }
    }
    if (schema.additionalProperties === false) {
      for (const key of Object.keys(value)) {
        if (!(key in properties)) {
          errors.push(`${path}: unexpected field "${key}"`)
        }
      }
    }
  }

  return errors
}

function readJson(path) {
  return JSON.parse(readFileSync(path, 'utf8'))
}

function loadSchemas() {
  const files = readdirSync(SCHEMA_DIR).filter((file) => file.endsWith('.schema.json')).sort()
  const schemas = new Map()
  for (const file of files) {
    const schema = readJson(join(SCHEMA_DIR, file))
    const contractId = schema['x-abide-contract']?.id
    check(typeof contractId === 'string', `${file}: missing x-abide-contract.id`)
    if (typeof contractId === 'string') {
      check(!schemas.has(contractId), `${file}: duplicate contract id "${contractId}"`)
      schemas.set(contractId, { file, schema })
    }
  }
  return schemas
}

function checkSchemaInvariants(schemas) {
  equal(schemas.size, EXPECTED_CONTRACTS.length, 'number of published contracts')
  for (const id of EXPECTED_CONTRACTS) {
    check(schemas.has(id), `missing JSON Schema for contract "${id}"`)
  }

  const seenIds = new Set()
  for (const [id, { file, schema }] of schemas) {
    const version = schema['x-abide-contract']?.version
    const slug = file.replace(/\.schema\.json$/, '')

    equal(schema.$schema, 'https://json-schema.org/draft/2020-12/schema', `${file}: $schema`)
    check(Number.isInteger(version), `${file}: x-abide-contract.version must be an integer`)
    equal(schema['x-abide-contract']?.owner, 'M0', `${file}: x-abide-contract.owner`)
    equal(
      schema.$id,
      `https://abide.app/contracts/${slug}/v${version}`,
      `${file}: $id must encode the contract slug and version`,
    )
    check(!seenIds.has(schema.$id), `${file}: duplicate $id ${schema.$id}`)
    seenIds.add(schema.$id)

    check(typeof schema.title === 'string' && schema.title.length > 0, `${file}: missing title`)
    check(
      typeof schema.description === 'string' && schema.description.length > 0,
      `${file}: missing description`,
    )
    equal(schema.type, 'object', `${file}: top-level type`)
    equal(schema.additionalProperties, false, `${file}: additionalProperties`)
    equal(
      schema.properties?.schemaVersion?.const,
      version,
      `${file}: schemaVersion const must match x-abide-contract.version`,
    )
    check(
      (schema.required ?? []).includes('schemaVersion'),
      `${file}: schemaVersion must be required`,
    )
    for (const required of schema.required ?? []) {
      check(
        Object.hasOwn(schema.properties ?? {}, required),
        `${file}: required field "${required}" has no property schema`,
      )
    }
  }
}

function checkFixtures(schemas) {
  const manifest = readJson(CASES_PATH)
  check(Array.isArray(manifest.cases), 'cases.json: "cases" must be an array')
  const cases = Array.isArray(manifest.cases) ? manifest.cases : []

  let validCount = 0
  let invalidCount = 0
  const coverage = new Map(EXPECTED_CONTRACTS.map((id) => [id, { valid: 0, invalid: 0 }]))

  for (const testCase of cases) {
    const label = `${testCase.contract}/${testCase.file}`
    const entry = schemas.get(testCase.contract)
    check(entry !== undefined, `${label}: unknown contract "${testCase.contract}"`)
    if (entry === undefined) continue

    let document
    try {
      document = readJson(join(FIXTURES_DIR, testCase.file))
    } catch (error) {
      failures.push(`${label}: cannot read fixture (${error.message})`)
      checks += 1
      continue
    }

    const errors = validate(document, entry.schema, '$', [])
    // Some rules (unique ids, cross-field references and bounds) cannot be
    // expressed in JSON Schema. Those fixtures are marked schemaValid: true and
    // are proven invalid by the runtime parser in contracts.test.ts.
    const schemaShouldAccept = testCase.valid || testCase.schemaValid === true

    if (testCase.valid) {
      validCount += 1
      coverage.get(testCase.contract).valid += 1
    } else {
      invalidCount += 1
      coverage.get(testCase.contract).invalid += 1
    }

    if (schemaShouldAccept) {
      check(errors.length === 0, `${label}: expected valid, schema reported:\n    ${errors.join('\n    ')}`)
    } else {
      check(errors.length > 0, `${label}: expected invalid, but the schema accepted it`)
    }
  }

  check(validCount > 0, 'cases.json: needs at least one valid fixture')
  check(invalidCount > 0, 'cases.json: needs at least one invalid fixture')

  for (const [id, counts] of coverage) {
    check(counts.valid > 0, `${id}: needs at least one valid fixture`)
    check(counts.invalid > 0, `${id}: needs at least one invalid fixture`)
  }

  return { validCount, invalidCount, total: cases.length }
}

function checkDocumentation(schemas) {
  let doc
  try {
    doc = readFileSync(DOC_PATH, 'utf8')
  } catch {
    failures.push(`missing contract documentation at ${DOC_PATH}`)
    checks += 1
    return
  }

  for (const [id, { schema }] of schemas) {
    check(doc.includes(schema.$id), `docs must reference ${schema.$id}`)
    check(doc.includes(`\`${id}\``), `docs must name the contract id \`${id}\``)
  }
  check(doc.includes('tests/define-versioned-check.mjs'), 'docs must document the check command')
  check(
    doc.includes('tests/fixtures/define-versioned/cases.json'),
    'docs must point at the fixture manifest',
  )
  check(
    doc.includes('src/define-versioned/contracts.test.ts'),
    'docs must point at the runtime contract tests',
  )
  check(/schemaVersion/i.test(doc), 'docs must describe the schemaVersion field')
}

const schemas = loadSchemas()
checkSchemaInvariants(schemas)
const fixtureSummary = checkFixtures(schemas)
checkDocumentation(schemas)

if (failures.length > 0) {
  console.error(`\n✗ define-versioned check failed (${failures.length} of ${checks} checks)\n`)
  for (const failure of failures) console.error(`  - ${failure}`)
  console.error('')
  process.exit(1)
}

console.log('✓ define-versioned check passed')
console.log(`  contracts: ${schemas.size}`)
console.log(
  `  fixtures: ${fixtureSummary.total} (${fixtureSummary.validCount} valid, ${fixtureSummary.invalidCount} invalid)`,
)
console.log(`  checks: ${checks}`)
