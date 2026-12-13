#!/usr/bin/env node
/**
 * Architecture check for the modular feature workstream.
 *
 * Run with:
 *   node tests/establish-modular-check.mjs
 *
 * Node strips TypeScript types natively (Node >= 22.18 or 23.6), so this
 * script can import the registry directly without a build step or dev
 * dependency. It verifies the
 * feature manifest, dependency graph, shared boundaries, import conventions,
 * fixtures, and the architecture document.
 *
 * The wiring stream owns adding this command to package.json and CI; the check
 * intentionally has no package.json side effects of its own.
 */
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const scriptDir = dirname(fileURLToPath(import.meta.url))
const repoRoot = resolve(scriptDir, '..')
const registryEntry = join(repoRoot, 'src/establish-modular/index.ts')
const contractsEntry = join(repoRoot, 'src/lib/contracts.ts')

const results = []

function must(condition, message) {
  if (!condition) {
    throw new Error(message)
  }
}

function check(name, fn) {
  try {
    fn()
    results.push({ name, ok: true })
    console.log(`PASS  ${name}`)
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error)
    results.push({ name, ok: false, detail })
    console.log(`FAIL  ${name}`)
    console.log(`      ${detail}`)
  }
}

function readJson(relativePath) {
  const fullPath = join(repoRoot, relativePath)
  must(existsSync(fullPath), `missing fixture: ${relativePath}`)
  return JSON.parse(readFileSync(fullPath, 'utf8'))
}

function walk(dir) {
  const files = []
  for (const name of readdirSync(dir)) {
    const fullPath = join(dir, name)
    if (statSync(fullPath).isDirectory()) {
      files.push(...walk(fullPath))
    } else {
      files.push(fullPath)
    }
  }
  return files
}

const EXPECTED_FEATURE_IDS = [
  'shell',
  'timer',
  'tasks',
  'scripture',
  'breathing',
  'artwork',
  'settings',
]

const EXPECTED_DECISION_CODES = [
  'external',
  'contracts',
  'shared-boundary',
  'feature-public',
  'relative-internal',
  'legacy-path',
  'deep-feature-import',
  'shared-deep-import',
  'undeclared-feature',
  'unknown-feature',
  'relative-escape',
]

let architecture
let contracts
try {
  architecture = await import(pathToFileURL(registryEntry).href)
  contracts = await import(pathToFileURL(contractsEntry).href)
} catch (error) {
  console.error('Unable to load the architecture registry.')
  console.error(error)
  process.exit(1)
}

check('registry: architecture entry loads without React or aliases', () => {
  must(architecture.FEATURE_MODULES.length > 0, 'no feature modules exported')
  must(
    typeof architecture.evaluateFeatureImport === 'function',
    'evaluateFeatureImport is not exported',
  )
  must(
    typeof architecture.validateFeatureGraph === 'function',
    'validateFeatureGraph is not exported',
  )
})

check('registry: every expected feature module is registered exactly once', () => {
  const ids = architecture.FEATURE_MODULES.map((module) => module.id)
  must(ids.length === new Set(ids).size, `duplicate ids: ${ids.join(', ')}`)
  for (const id of EXPECTED_FEATURE_IDS) {
    must(ids.includes(id), `missing feature module: ${id}`)
  }
  for (const id of ids) {
    must(EXPECTED_FEATURE_IDS.includes(id), `unexpected feature module: ${id}`)
  }
})

check('registry: dependency graph is acyclic and references known modules', () => {
  const issues = architecture.validateFeatureGraph(
    architecture.FEATURE_MODULES,
  )
  must(
    issues.length === 0,
    issues.map((issue) => issue.message).join('; '),
  )
})

check('registry: module owners match src/lib/contracts.ts FEATURE_OWNERS', () => {
  for (const module of architecture.FEATURE_MODULES) {
    const contractOwner = contracts.FEATURE_OWNERS[module.id]
    must(
      contractOwner === module.owner,
      `${module.id}: registry=${module.owner} contracts=${contractOwner ?? 'missing'}`,
    )
  }
})

check('registry: canonical directories and public entries match feature ids', () => {
  for (const module of architecture.FEATURE_MODULES) {
    must(
      module.directory === `src/features/${module.id}`,
      `${module.id}: directory=${module.directory}`,
    )
    must(
      module.entry === `src/features/${module.id}/index.ts`,
      `${module.id}: entry=${module.entry}`,
    )
  }
})

check('registry: shared boundary references resolve and sources exist', () => {
  const boundaryIds = new Set(
    architecture.SHARED_BOUNDARIES.map((boundary) => boundary.id),
  )
  must(
    boundaryIds.size === architecture.SHARED_BOUNDARIES.length,
    'duplicate shared boundary ids',
  )
  for (const module of architecture.FEATURE_MODULES) {
    for (const boundaryId of module.usesShared) {
      must(
        boundaryIds.has(boundaryId),
        `${module.id} consumes unknown boundary "${boundaryId}"`,
      )
    }
  }
  for (const boundary of architecture.SHARED_BOUNDARIES) {
    for (const sourcePath of boundary.sourcePaths) {
      must(
        existsSync(join(repoRoot, sourcePath)),
        `boundary "${boundary.id}" source missing: ${sourcePath}`,
      )
    }
  }
})

check('shared UI: components exist and are re-exported by the barrel', () => {
  const barrelPath = join(repoRoot, 'src/establish-modular/shared/index.ts')
  must(existsSync(barrelPath), 'missing src/establish-modular/shared/index.ts')
  const barrel = readFileSync(barrelPath, 'utf8')
  must(
    architecture.SHARED_COMPONENTS.length > 0,
    'no shared components registered',
  )
  for (const component of architecture.SHARED_COMPONENTS) {
    must(
      existsSync(join(repoRoot, component.source)),
      `missing shared component source: ${component.source}`,
    )
    must(
      barrel.includes(component.exportName),
      `shared barrel does not export ${component.exportName}`,
    )
  }
})

check('layout: feature boundary manifests and current paths exist', () => {
  for (const module of architecture.FEATURE_MODULES) {
    must(
      existsSync(
        join(repoRoot, 'src/establish-modular/features', module.id, 'module.ts'),
      ),
      `missing boundary manifest for ${module.id}`,
    )
    for (const currentPath of module.currentPaths) {
      must(
        existsSync(join(repoRoot, currentPath)),
        `${module.id}: declared current path missing: ${currentPath}`,
      )
    }
  }
})

check('imports: registry files stay relative so Node can load them', () => {
  const registryRoot = join(repoRoot, 'src/establish-modular')
  const reactBarrels = ['shared/index.ts', 'platform/index.ts'].map((path) =>
    join(registryRoot, path),
  )
  for (const file of walk(registryRoot)) {
    const isProductionModule =
      file.endsWith('.ts') && !file.endsWith('.test.ts')
    if (!isProductionModule || reactBarrels.includes(file)) {
      continue
    }
    const specifiers = architecture.scanImportSpecifiers(
      readFileSync(file, 'utf8'),
    )
    for (const specifier of specifiers) {
      must(
        specifier.startsWith('.'),
        `${relative(repoRoot, file)} imports "${specifier}"; registry files must use relative imports`,
      )
    }
  }
})

check('imports: aliases and entry builders agree with shared boundaries', () => {
  const sharedUi = architecture.SHARED_BOUNDARIES.find(
    (boundary) => boundary.id === 'shared-ui',
  )
  const contractsBoundary = architecture.SHARED_BOUNDARIES.find(
    (boundary) => boundary.id === 'contracts',
  )
  must(sharedUi, 'missing shared-ui boundary')
  must(contractsBoundary, 'missing contracts boundary')
  must(
    sharedUi.consumerImport === architecture.IMPORT_ALIASES.sharedUi,
    `shared-ui import ${sharedUi.consumerImport} != ${architecture.IMPORT_ALIASES.sharedUi}`,
  )
  must(
    contractsBoundary.consumerImport === architecture.IMPORT_ALIASES.contracts,
    `contracts import ${contractsBoundary.consumerImport} != ${architecture.IMPORT_ALIASES.contracts}`,
  )
  for (const id of EXPECTED_FEATURE_IDS) {
    const expected = `@/features/${id}`
    must(
      architecture.featureEntrySpecifier(id) === expected,
      `featureEntrySpecifier(${id})=${architecture.featureEntrySpecifier(id)}`,
    )
  }
})

check('fixtures: import convention decisions match expectations', () => {
  const fixture = readJson('tests/fixtures/establish-modular/import-cases.json')
  must(Array.isArray(fixture.cases), 'import-cases.json is missing cases')
  const covered = new Set()
  for (const testCase of fixture.cases) {
    const options =
      testCase.fromFile === undefined
        ? {}
        : { fromFile: testCase.fromFile }
    const decision = architecture.evaluateFeatureImport(
      testCase.from,
      testCase.specifier,
      options,
    )
    must(
      decision.allowed === testCase.allowed,
      `${testCase.name}: allowed=${decision.allowed}, expected ${testCase.allowed} (${decision.code})`,
    )
    must(
      decision.code === testCase.code,
      `${testCase.name}: code=${decision.code}, expected ${testCase.code}`,
    )
    covered.add(testCase.code)
  }
  for (const code of EXPECTED_DECISION_CODES) {
    must(covered.has(code), `no fixture covers decision code "${code}"`)
  }
})

check('fixtures: dependency cycle detector handles acyclic and cyclic graphs', () => {
  const fixture = readJson('tests/fixtures/establish-modular/cycle-cases.json')
  const acyclicCycles = architecture.findDependencyCycles(fixture.acyclic)
  must(
    acyclicCycles.length === 0,
    `false positive cycle: ${JSON.stringify(acyclicCycles)}`,
  )
  const cyclicCycles = architecture.findDependencyCycles(fixture.cyclic)
  must(cyclicCycles.length > 0, 'failed to detect the fixture cycle')
  const cycleMembers = new Set(cyclicCycles.flat())
  for (const id of fixture.expectedCycle) {
    must(cycleMembers.has(id), `cycle is missing "${id}"`)
  }
})

check('docs: architecture document covers modules, owners, and conventions', () => {
  const docPath = join(repoRoot, 'docs/contracts/ESTABLISH-MODULAR.md')
  must(existsSync(docPath), 'missing docs/contracts/ESTABLISH-MODULAR.md')
  const doc = readFileSync(docPath, 'utf8')
  for (const heading of [
    '## Module ownership',
    '## Workstream ownership',
    '## Import conventions',
    '## Shared component boundary',
    '## Enforcement',
  ]) {
    must(doc.includes(heading), `missing heading: ${heading}`)
  }
  for (const module of architecture.FEATURE_MODULES) {
    must(doc.includes(`| \`${module.id}\` | ${module.owner} |`), `missing ownership row for ${module.id}`)
  }
  for (const boundary of architecture.SHARED_BOUNDARIES) {
    must(doc.includes(`\`${boundary.id}\``), `missing shared boundary ${boundary.id}`)
  }
  must(doc.includes('`src/lib/contracts.ts`'), 'doc must reference the contracts SSOT')
  must(doc.includes('@/features/<feature>'), 'doc must show the feature entry alias')
  must(
    doc.includes('tests/establish-modular-check.mjs'),
    'doc must document the enforcement command',
  )
})

/** Repo-relative non-test source files that each need exactly one owner. */
const sourceFiles = walk(join(repoRoot, 'src'))
  .map((file) => relative(repoRoot, file))
  .filter(
    (file) =>
      /\.tsx?$/.test(file) &&
      !/(\.test\.tsx?|\.d\.ts)$/.test(file) &&
      !/^src\/(establish-modular|test)\//.test(file),
  )

function ownersOf(file) {
  return [
    ...architecture.FEATURE_MODULES.filter(
      (module) =>
        module.currentPaths.includes(file) ||
        file.startsWith(`${module.directory}/`),
    ),
    ...architecture.SHARED_BOUNDARIES.filter((boundary) =>
      boundary.sourcePaths.includes(file),
    ),
  ]
}

/** Repo-relative file an import points at, or null for packages. */
function resolveImport(fromFile, specifier) {
  let base
  if (specifier.startsWith('@/')) {
    base = join(repoRoot, 'src', specifier.slice(2))
  } else if (specifier.startsWith('.')) {
    base = join(repoRoot, dirname(fromFile), specifier)
  } else {
    return null
  }
  const found = ['', '.ts', '.tsx', '/index.ts']
    .map((suffix) => base + suffix)
    .find((path) => existsSync(path) && statSync(path).isFile())
  must(found, `${fromFile}: cannot resolve "${specifier}"`)
  return relative(repoRoot, found)
}

function importedFiles(file) {
  return architecture
    .scanImportSpecifiers(readFileSync(join(repoRoot, file), 'utf8'))
    .map((specifier) => resolveImport(file, specifier))
    .filter((target) => target !== null && /\.tsx?$/.test(target))
}

check('imports: multi-line imports and re-exports are reported', () => {
  const source = [
    "import {\n  x,\n} from './a'",
    "export {\n  y,\n} from './b'",
    "import type {\n  Z,\n} from './c'",
    "import d, {\n  e,\n} from './d'",
    "export type {\n  F,\n} from './e'",
    "export * as g from './f'",
  ].join('\n')
  const found = architecture.scanImportSpecifiers(source).sort().join()
  must(found === './a,./b,./c,./d,./e,./f', `scanned: ${found}`)
})

check('ownership: every source file has exactly one owner', () => {
  const bad = sourceFiles
    .filter((file) => ownersOf(file).length !== 1)
    .map((file) => `${file} (${ownersOf(file).length})`)
  must(bad.length === 0, bad.join(', '))
})

check('boundary: every real cross-module import is declared', () => {
  const bad = []
  for (const module of architecture.FEATURE_MODULES) {
    for (const file of module.currentPaths) {
      for (const target of importedFiles(file)) {
        for (const owner of ownersOf(target)) {
          const declared =
            'currentPaths' in owner ? module.dependsOn : module.usesShared
          if (owner.id !== module.id && !declared.includes(owner.id)) {
            bad.push(`${module.id} -> ${owner.id} (${file})`)
          }
        }
      }
    }
  }
  for (const boundary of architecture.SHARED_BOUNDARIES) {
    for (const file of boundary.sourcePaths.filter((path) => /\.tsx?$/.test(path))) {
      for (const target of importedFiles(file)) {
        if (ownersOf(target).some((owner) => 'currentPaths' in owner)) {
          bad.push(`shared ${boundary.id} -> ${target} (${file})`)
        }
      }
    }
  }
  must(bad.length === 0, bad.join('; '))
})

check('layout: every public entry exists and re-exports only its own module', () => {
  for (const module of architecture.FEATURE_MODULES) {
    must(existsSync(join(repoRoot, module.entry)), `missing entry: ${module.entry}`)
    const targets = importedFiles(module.entry)
    must(targets.length > 0, `${module.entry} re-exports nothing`)
    for (const target of targets) {
      must(
        module.currentPaths.includes(target) ||
          target.startsWith(`${module.directory}/`),
        `${module.entry} reaches outside its module: ${target}`,
      )
    }
  }
})

const failures = results.filter((result) => !result.ok)
console.log('')
console.log(`${results.length - failures.length}/${results.length} checks passed`)

if (failures.length > 0) {
  console.error(`\nModular architecture check failed (${failures.length} failure(s)).`)
  process.exit(1)
}

console.log('Modular architecture check passed.')
