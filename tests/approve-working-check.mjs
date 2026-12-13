#!/usr/bin/env node
/**
 * Owner approval check for the M0 working brand (SEOS workstream H).
 *
 * Run with:
 *   node tests/approve-working-check.mjs
 *
 * Node 22.18+ / 23.6+ strips TypeScript types on import, so this script
 * exercises the real approval module rather than a copy. It verifies the
 * machine-readable snapshot, owner sign-off, shipped shell/PWA metadata,
 * design-token agreement, MVP scope boundary, mutation fixtures, and the
 * human contract document.
 *
 * The wiring stream owns adding this command to package.json and CI; the check
 * intentionally has no package.json side effects of its own.
 */
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const scriptDir = dirname(fileURLToPath(import.meta.url))
const repoRoot = resolve(scriptDir, '..')
const modulePath = join(repoRoot, 'src', 'approve-working', 'index.ts')
const cssPath = join(repoRoot, 'src', 'index.css')
const shellPath = join(repoRoot, 'src', 'components', 'AppShell.tsx')
const indexHtmlPath = join(repoRoot, 'index.html')
const manifestPath = join(repoRoot, 'public', 'manifest.webmanifest')
const docPath = join(repoRoot, 'docs', 'contracts', 'APPROVE-WORKING.md')
const snapshotPath = join(
  repoRoot,
  'tests',
  'fixtures',
  'approve-working',
  'approval-record.json',
)
const casesPath = join(
  repoRoot,
  'tests',
  'fixtures',
  'approve-working',
  'cases.json',
)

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

function canonical(value) {
  if (Array.isArray(value)) return value.map(canonical)
  if (value !== null && typeof value === 'object') {
    return Object.fromEntries(
      Object.keys(value)
        .sort()
        .map((key) => [key, canonical(value[key])]),
    )
  }
  return value
}

function assertDeepEqual(actual, expected, label) {
  const actualJson = JSON.stringify(canonical(actual))
  const expectedJson = JSON.stringify(canonical(expected))
  assert(
    actualJson === expectedJson,
    `${label}: module record and fixture snapshot differ; regenerate the snapshot from src/approve-working/approval.ts`,
  )
}

function readText(path) {
  assert(existsSync(path), `missing file: ${path}`)
  return readFileSync(path, 'utf8')
}

function readJson(path) {
  return JSON.parse(readText(path))
}

function sorted(values) {
  return [...values].sort()
}

let approval
let validateWorkingBrandApproval
let assertWorkingBrandApproved
let canFinalizePublicBranding
let required
try {
  const module = await import(pathToFileURL(modulePath).href)
  approval = module.WORKING_BRAND_APPROVAL
  validateWorkingBrandApproval = module.validateWorkingBrandApproval
  assertWorkingBrandApproved = module.assertWorkingBrandApproved
  canFinalizePublicBranding = module.canFinalizePublicBranding
  required = {
    decisions: module.REQUIRED_DECISION_IDS,
    palette: module.REQUIRED_PALETTE_TOKENS,
    typography: module.REQUIRED_TYPOGRAPHY_TOKENS,
    shape: module.REQUIRED_SHAPE_TOKENS,
    inScope: module.REQUIRED_IN_SCOPE_IDS,
    outOfScope: module.REQUIRED_OUT_OF_SCOPE_IDS,
  }
} catch (error) {
  console.error('Unable to load the working-brand approval module.')
  console.error(error)
  process.exit(1)
}

const designTokensCss = readText(cssPath)
const doc = existsSync(docPath) ? readFileSync(docPath, 'utf8') : ''
const snapshot = readJson(snapshotPath)
const cases = readJson(casesPath)

function codesOf(value) {
  return validateWorkingBrandApproval(value, { designTokensCss }).map(
    (issue) => issue.code,
  )
}

function paletteEntry(token) {
  return approval.decisions.visualDirection.palette.find(
    (entry) => entry.token === token,
  )
}

function clone(value) {
  return JSON.parse(JSON.stringify(value))
}

function applyMutation(target, mutation) {
  const parts = mutation.path.split('.')
  let cursor = target
  for (const part of parts.slice(0, -1)) {
    assert(
      cursor !== null && typeof cursor === 'object',
      `mutation path "${mutation.path}" is not traversable at "${part}"`,
    )
    cursor = cursor[part]
  }
  const key = parts[parts.length - 1]
  assert(
    cursor !== null && typeof cursor === 'object',
    `mutation path "${mutation.path}" does not resolve`,
  )
  if (mutation.op === 'set') {
    cursor[key] = mutation.value
  } else if (mutation.op === 'delete') {
    delete cursor[key]
  } else if (mutation.op === 'push') {
    assert(
      Array.isArray(cursor[key]),
      `mutation path "${mutation.path}" is not an array`,
    )
    cursor[key].push(mutation.value)
  } else {
    throw new Error(`unknown mutation op "${mutation.op}"`)
  }
}

// --- Module surface --------------------------------------------------------

check('module exposes the approval record, validator, and guard API', () => {
  assert(approval !== null && typeof approval === 'object', 'missing approval record')
  assert(
    typeof validateWorkingBrandApproval === 'function',
    'missing validateWorkingBrandApproval',
  )
  assert(
    typeof assertWorkingBrandApproved === 'function',
    'missing assertWorkingBrandApproved',
  )
  assert(
    typeof canFinalizePublicBranding === 'function',
    'missing canFinalizePublicBranding',
  )
  for (const [label, values] of Object.entries(required)) {
    assert(Array.isArray(values) && values.length > 0, `missing requirement list: ${label}`)
  }
})

check('machine-readable snapshot matches the approval module', () => {
  assertDeepEqual(
    approval,
    snapshot,
    'approval-record.json should serialize WORKING_BRAND_APPROVAL',
  )
})

check('canonical approval record passes every validation gate', () => {
  const issues = validateWorkingBrandApproval(approval, { designTokensCss })
  assert(
    issues.length === 0,
    `expected no issues, received: ${issues.map((issue) => `${issue.code} (${issue.message})`).join('; ')}`,
  )
})

// --- Owner sign-off and public-branding gate -------------------------------

check('owner approved the working brand on a valid ISO date', () => {
  const signoff = approval.approval
  assertEqual(approval.status, 'approved', 'status')
  assertEqual(signoff.approvedBy, '@mitchelldawkinsjr', 'approvedBy')
  assert(
    /^\d{4}-\d{2}-\d{2}$/.test(signoff.approvedAt),
    `approvedAt is not YYYY-MM-DD: ${signoff.approvedAt}`,
  )
  assert(
    !Number.isNaN(new Date(`${signoff.approvedAt}T00:00:00.000Z`).getTime()),
    'approvedAt is not a real date',
  )
  assert(signoff.approvedVia.length > 0, 'approvedVia is empty')
  assert(signoff.recordedBy.length > 0, 'recordedBy is empty')
})

check('public branding is not finalized by this working-brand gate', () => {
  assertEqual(approval.publicBranding.finalized, false, 'publicBranding.finalized')
  assertEqual(
    approval.publicBranding.finalizationRequires,
    'separate-owner-signoff',
    'publicBranding.finalizationRequires',
  )
  assertEqual(canFinalizePublicBranding(), false, 'canFinalizePublicBranding()')
  assert(
    doc.includes('does **not** finalize public branding'),
    'contract doc does not state that public branding stays unfinalized',
  )
})

// --- Name and visual direction in the shipped product ---------------------

check('working name and tagline match the shipped app shell', () => {
  const shell = readText(shellPath)
  const name = approval.decisions.workingName.name
  const tagline = approval.decisions.workingName.tagline
  assert(shell.includes(name), `AppShell does not render the approved name "${name}"`)
  assert(shell.includes(tagline), `AppShell does not render the approved tagline`)
  assertEqual(
    approval.decisions.workingName.tagline,
    'Focus with purpose. Rest in His presence.',
    'tagline',
  )
})

check('PWA metadata uses the approved name and palette', () => {
  const html = readText(indexHtmlPath)
  const manifest = readJson(manifestPath)
  const name = approval.decisions.workingName.name
  const forest = paletteEntry('--color-abide-forest')
  const cream = paletteEntry('--color-abide-cream')
  assert(forest && cream, 'forest or cream palette entry is missing')
  assert(html.includes(`<title>${name}</title>`), 'index.html title does not use the working name')
  assert(
    html.includes(`content="${forest.hex}"`),
    'index.html theme-color does not use the approved forest token',
  )
  assertEqual(manifest.short_name, name, 'manifest short_name')
  assertEqual(manifest.theme_color, forest.hex, 'manifest theme_color')
  assertEqual(manifest.background_color, cream.hex, 'manifest background_color')
  assert(
    manifest.description.includes(approval.decisions.workingName.tagline),
    'manifest description does not include the approved tagline',
  )
})

check('visual direction tokens exist and agree with src/index.css', () => {
  for (const token of required.palette) {
    const entry = paletteEntry(token)
    assert(entry, `palette entry missing: ${token}`)
    assert(
      designTokensCss.includes(`${token}: ${entry.hex}`),
      `${token} should be ${entry.hex} in src/index.css`,
    )
  }
  for (const token of required.typography) {
    assert(
      approval.decisions.visualDirection.typography.some(
        (entry) => entry.token === token,
      ),
      `typography entry missing: ${token}`,
    )
    assert(designTokensCss.includes(`${token}:`), `${token} missing from src/index.css`)
  }
  const shape = approval.decisions.visualDirection.shape
  for (const token of required.shape) {
    assert(
      shape.radiusToken === token || shape.shadowToken === token,
      `shape token missing from approval record: ${token}`,
    )
    assert(designTokensCss.includes(`${token}:`), `${token} missing from src/index.css`)
  }
  assert(
    approval.decisions.visualDirection.motion.reducedMotion.includes(
      'prefers-reduced-motion',
    ),
    'motion guidance must mention prefers-reduced-motion',
  )
  assert(
    approval.decisions.visualDirection.accessibility.length >= 3,
    'visual direction needs at least three accessibility rules',
  )
})

// --- MVP scope -------------------------------------------------------------

check('MVP scope includes required capabilities and defers post-V1 work', () => {
  const { inScope, outOfScope } = approval.decisions.mvpScope
  const inIds = inScope.map((item) => item.id)
  const outIds = outOfScope.map((item) => item.id)

  for (const id of required.inScope) {
    assert(inIds.includes(id), `MVP is missing in-scope capability: ${id}`)
  }
  for (const id of required.outOfScope) {
    assert(outIds.includes(id), `MVP must explicitly defer: ${id}`)
  }
  for (const id of inIds) {
    assert(!outIds.includes(id), `capability appears in both scope lists: ${id}`)
  }
  for (const item of inScope) {
    assert(item.milestone !== 'post-v1', `in-scope item targets post-v1: ${item.id}`)
  }
  for (const item of outOfScope) {
    assertEqual(item.milestone, 'post-v1', `out-of-scope ${item.id} milestone`)
  }
  assert(
    inIds.length === new Set(inIds).size,
    'duplicate in-scope ids',
  )
  assert(
    outIds.length === new Set(outIds).size,
    'duplicate out-of-scope ids',
  )
})

// --- Guard behavior and fixtures -------------------------------------------

check('approval guard rejects draft, premature, and incomplete records', () => {
  const draft = clone(approval)
  draft.status = 'draft'
  let threw = false
  try {
    assertWorkingBrandApproved(draft)
  } catch (error) {
    threw = error instanceof Error && error.message.includes('approval-status')
  }
  assert(threw, 'assertWorkingBrandApproved accepted a draft record')

  const premature = clone(approval)
  premature.publicBranding.finalized = true
  assert(
    codesOf(premature).includes('public-branding-finalized-before-approval'),
    'validator accepted finalized public branding',
  )

  const missing = clone(approval)
  delete missing.decisions.visualDirection
  assert(
    codesOf(missing).includes('decision-missing:visual-direction'),
    'validator accepted a missing visual direction',
  )
})

check('mutation fixtures produce exactly the expected issue codes', () => {
  assert(
    Array.isArray(cases.cases) && cases.cases.length >= 6,
    'expected at least six mutation cases',
  )
  for (const testCase of cases.cases) {
    const record = clone(snapshot)
    for (const mutation of testCase.mutations) {
      applyMutation(record, mutation)
    }
    const actual = sorted(codesOf(record))
    const expected = sorted(testCase.expectedCodes)
    assert(
      JSON.stringify(actual) === JSON.stringify(expected),
      `case "${testCase.name}": expected [${expected.join(', ')}], received [${actual.join(', ')}]`,
    )
  }
})

// --- Contract document -----------------------------------------------------

check('contract document records the approval, decisions, and scope', () => {
  assert(doc.length > 0, 'contract document is missing')
  const phrases = [
    '# Working brand approval',
    '**Status:** Approved',
    `**Owner:** ${approval.approval.approvedBy}`,
    `**Approved:** ${approval.approval.approvedAt}`,
    `**Recorded by:** ${approval.approval.recordedBy}`,
    '## Owner sign-off',
    '## D1 — Working product name',
    '## D2 — Initial visual direction',
    '## D3 — V1 MVP scope',
    '## Public branding gate',
    '## Change control',
    '## Verification',
    'does **not** finalize public branding',
    approval.decisions.workingName.name,
    approval.decisions.workingName.tagline,
    approval.decisions.visualDirection.title,
    ...required.decisions,
    ...required.palette,
    ...required.typography,
    ...required.shape,
    ...required.inScope,
    ...required.outOfScope,
  ]
  for (const phrase of phrases) {
    assert(doc.includes(phrase), `contract document is missing: ${phrase}`)
  }
})

check('contract document points at its source of truth and executable check', () => {
  const phrases = [
    'src/approve-working/index.ts',
    'tests/fixtures/approve-working/approval-record.json',
    'node tests/approve-working-check.mjs',
  ]
  for (const phrase of phrases) {
    assert(doc.includes(phrase), `contract document is missing: ${phrase}`)
  }
})

// --- Summary ---------------------------------------------------------------

console.log('')
console.log(
  `Summary: ${passed.length} passed, ${failed.length} failed, ${passed.length + failed.length} checks`,
)
if (failed.length > 0) {
  for (const failure of failed) {
    console.error(`FAILED  ${failure.name}: ${failure.message}`)
  }
  process.exit(1)
}
