#!/usr/bin/env node
/**
 * Independent contract check for the establish-responsive workstream.
 *
 * Verifies the deliverable without importing TypeScript or a test runner:
 * required files, token CSS declarations, theme coverage, reduced-motion
 * fallbacks, breakpoints, shell/control markup hooks, documentation sections,
 * and isolation from legacy shell modules.
 *
 * Run: node tests/establish-responsive-check.mjs
 */

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const scriptDirectory = path.dirname(fileURLToPath(import.meta.url))
const repositoryRoot = path.resolve(scriptDirectory, '..')
const fixtureDirectory = path.join(scriptDirectory, 'fixtures', 'establish-responsive')

const tokensFixture = readJson(path.join(fixtureDirectory, 'tokens.expected.json'))
const shellFixture = readJson(path.join(fixtureDirectory, 'shell.expected.json'))

let passed = 0
const failures = []

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, 'utf8'))
}

function read(relativePath) {
  return fs.readFileSync(path.join(repositoryRoot, relativePath), 'utf8')
}

function assert(condition, message) {
  if (!condition) {
    throw new Error(message)
  }
}

function run(label, check) {
  try {
    check()
    passed += 1
    console.log(`  PASS  ${label}`)
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    failures.push({ label, message })
    console.log(`  FAIL  ${label}: ${message}`)
  }
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function normalize(value) {
  return value.replace(/\s+/g, ' ').trim()
}

function extractBlock(css, selector) {
  const pattern = new RegExp(`${escapeRegExp(selector)}\\s*\\{([^}]*)\\}`, 's')
  const match = pattern.exec(css)
  assert(match?.[1], `missing CSS block ${selector}`)
  return match[1]
}

function parseCustomProperties(block) {
  const declarations = new Map()
  const pattern = /(--er-[a-z0-9-]+)\s*:\s*([^;]+);/g
  let match = pattern.exec(block)
  while (match) {
    const name = match[1]
    const value = match[2]
    if (name && value) {
      declarations.set(name, normalize(value))
    }
    match = pattern.exec(block)
  }
  return declarations
}

function expectIncludes(relativePath, needle) {
  const content = read(relativePath)
  assert(
    content.includes(needle),
    `${relativePath} must include ${JSON.stringify(needle)}`,
  )
}

console.log('establish-responsive check\n')

run('required files exist', () => {
  for (const relativePath of shellFixture.requiredFiles) {
    const absolutePath = path.join(repositoryRoot, relativePath)
    assert(fs.existsSync(absolutePath), `missing required file ${relativePath}`)
    assert(fs.statSync(absolutePath).isFile(), `${relativePath} is not a file`)
  }
})

run('fixture versions agree with TOKEN_VERSION', () => {
  const tokensSource = read('src/establish-responsive/tokens.ts')
  const versionMatch = /export const TOKEN_VERSION = (\d+)/.exec(tokensSource)
  assert(versionMatch?.[1], 'TOKEN_VERSION export not found')
  assert(
    Number(versionMatch[1]) === tokensFixture.version,
    `TOKEN_VERSION ${versionMatch[1]} != fixture ${tokensFixture.version}`,
  )
  assert(
    shellFixture.version === tokensFixture.version,
    'shell fixture version differs from token fixture version',
  )
})

run('all base token variables are declared in tokens.css', () => {
  const css = read('src/establish-responsive/tokens.css')
  const root = parseCustomProperties(extractBlock(css, ':root'))

  for (const [name, expected] of Object.entries(tokensFixture.baseVariables)) {
    const actual = root.get(name)
    assert(actual, `:root is missing ${name}`)
    assert(
      actual.includes(expected),
      `${name} = ${actual}, expected to include ${expected}`,
    )
  }
})

run('every theme defines all semantic color tokens', () => {
  const css = read('src/establish-responsive/tokens.css')

  for (const [theme, names] of Object.entries(tokensFixture.themes)) {
    const selector = theme === 'calm-light' ? ':root' : `[data-theme='${theme}']`
    const declarations = parseCustomProperties(extractBlock(css, selector))

    for (const name of names) {
      const value = declarations.get(name)
      assert(value, `${theme} is missing ${name}`)
      assert(/^#[0-9a-f]{6}$/i.test(value), `${theme} ${name} is not a hex color: ${value}`)
    }
  }
})

run('reduced motion overrides exist for attribute and media query', () => {
  const css = read('src/establish-responsive/tokens.css')
  const attribute = parseCustomProperties(extractBlock(css, "[data-motion='reduce']"))
  const media = parseCustomProperties(extractBlock(css, ":root:not([data-motion='full'])"))

  for (const name of tokensFixture.reducedMotionVariables) {
    assert(attribute.get(name) === '0.01ms', `[data-motion='reduce'] ${name} must be 0.01ms`)
    assert(media.get(name) === '0.01ms', `prefers-reduced-motion ${name} must be 0.01ms`)
  }
})

run('shell stylesheet uses documented breakpoints', () => {
  const css = read('src/establish-responsive/shell.css')
  for (const [name, width] of Object.entries(tokensFixture.breakpoints)) {
    assert(
      css.includes(`@media (min-width: ${width})`),
      `shell.css missing ${name} breakpoint at ${width}`,
    )
  }
})

run('shell stylesheet contains no raw hex colors', () => {
  const css = read('src/establish-responsive/shell.css')
  assert(!/#[0-9a-f]{3,8}\b/i.test(css), 'shell.css must consume theme tokens instead of hex colors')
})

run('shell stylesheet meets layout, target, focus, and motion requirements', () => {
  for (const needle of shellFixture.cssRequirements['src/establish-responsive/shell.css']) {
    expectIncludes('src/establish-responsive/shell.css', needle)
  }
  for (const needle of shellFixture.cssRequirements['src/establish-responsive/tokens.css']) {
    expectIncludes('src/establish-responsive/tokens.css', needle)
  }
})

run('AppShell provides skip link, landmarks, and focusable main target', () => {
  for (const needle of shellFixture.shellMarkup) {
    expectIncludes('src/establish-responsive/AppShell.tsx', needle)
  }
})

run('accessible controls use required semantics', () => {
  for (const [relativePath, needles] of Object.entries(shellFixture.controlMarkup)) {
    for (const needle of needles) {
      expectIncludes(relativePath, needle)
    }
  }
})

run('entry point exports the public API', () => {
  const index = read('src/establish-responsive/index.ts')
  for (const exportName of shellFixture.entryPointExports) {
    const pattern = new RegExp(`\\b${escapeRegExp(exportName)}\\b`)
    assert(pattern.test(index), `index.ts does not export ${exportName}`)
  }
})

run('documentation covers all contract sections', () => {
  const docs = read('docs/contracts/ESTABLISH-RESPONSIVE.md')
  for (const section of shellFixture.docsSections) {
    assert(docs.includes(section), `ESTABLISH-RESPONSIVE.md missing ${section}`)
  }
})

run('workstream source does not depend on legacy shell or router', () => {
  const sourceFiles = shellFixture.requiredFiles.filter(
    (relativePath) => relativePath.endsWith('.ts') || relativePath.endsWith('.tsx'),
  )

  for (const relativePath of sourceFiles) {
    const source = read(relativePath)
    assert(
      !source.includes("'@/components/") && !source.includes('"@/components/'),
      `${relativePath} must not import legacy components`,
    )
    assert(
      !source.includes('react-router-dom'),
      `${relativePath} must stay router-agnostic`,
    )
    assert(
      !source.includes("'./index.css'") && !source.includes('"@/index.css"'),
      `${relativePath} must not edit or import the legacy index.css`,
    )
  }
})

run('preferences module namespaces storage and applies document attributes', () => {
  const preferences = read('src/establish-responsive/preferences.ts')
  assert(
    preferences.includes("'abide.shell.theme'") &&
      preferences.includes("'abide.shell.motion'"),
    'storage keys must be namespaced under abide.shell',
  )
  assert(
    preferences.includes('root.dataset.theme') && preferences.includes('root.dataset.motion'),
    'applyPreferences must write data-theme and data-motion',
  )
  assert(
    preferences.includes('PREFERS_REDUCED_MOTION_QUERY'),
    'motion resolution must reference prefers-reduced-motion',
  )
})

run('provider resolves and persists both preferences', () => {
  const provider = read('src/establish-responsive/PreferencesProvider.tsx')
  assert(provider.includes('resolveTheme'), 'provider must resolve the theme preference')
  assert(provider.includes('resolveMotion'), 'provider must resolve the motion preference')
  assert(provider.includes('writeThemePreference'), 'provider must persist theme changes')
  assert(provider.includes('writeMotionPreference'), 'provider must persist motion changes')
})

/** Splits CSS into top-level statements and blocks (no braces inside strings here). */
function topLevel(css) {
  const source = css.replace(/\/\*[\s\S]*?\*\//g, '')
  const nodes = []
  let depth = 0
  let start = 0
  let open = 0
  for (let index = 0; index < source.length; index += 1) {
    const char = source[index]
    if (char === '{') {
      if (depth === 0) open = index
      depth += 1
    } else if (char === '}') {
      depth -= 1
      if (depth === 0) {
        const prelude = normalize(source.slice(start, open))
        nodes.push({ prelude, body: source.slice(open + 1, index) })
        start = index + 1
      }
    } else if (char === ';' && depth === 0) {
      nodes.push({ prelude: normalize(source.slice(start, index)), body: null })
      start = index + 1
    }
  }
  return nodes
}

function layerBody(name) {
  return topLevel(read('src/establish-responsive/shell.css'))
    .filter((node) => node.prelude === `@layer ${name}`)
    .map((node) => node.body)
    .join('\n')
}

run('shell.css declares Tailwind layer order and has no unlayered rules', () => {
  const nodes = topLevel(read('src/establish-responsive/shell.css'))
  assert(
    nodes[0]?.prelude === '@layer theme, base, components, utilities',
    'shell.css must declare the layer order first',
  )
  for (const node of nodes) {
    if (node.body === null) continue
    assert(/^@layer (base|components)$/.test(node.prelude), `unlayered rule: ${node.prelude}`)
  }
})

run('element defaults sit below component classes so the skip link keeps its color', () => {
  assert(layerBody('base').includes('.er-shell :where(a)'), 'link default must be in base')
  assert(!layerBody('components').includes(':where('), 'element defaults must not be components')
  assert(layerBody('components').includes('.er-shell__skip-link'), 'skip link must be a component')
})

run('nav scroll container leaves room for the focus ring', () => {
  const css = read('src/establish-responsive/shell.css')
  const nav = /\.er-shell__nav \{([^}]*)\}/.exec(css)?.[1] ?? ''
  const room = 'calc(var(--er-focus-ring-width) + var(--er-focus-ring-offset))'
  assert(nav.includes(`padding: ${room}`), 'nav needs padding for the focus ring')
  assert(nav.includes(`scroll-padding-inline: ${room}`), 'nav needs matching scroll padding')
  assert(!css.includes('justify-content: flex-end'), 'flex-end makes overflowing links unreachable')
})

run('wiring example keeps legacy pages light until they use tokens', () => {
  const docs = read('docs/contracts/ESTABLISH-RESPONSIVE.md')
  assert(
    docs.includes('<PreferencesProvider defaultThemePreference="calm-light">'),
    'wiring example must default to calm-light',
  )
})

if (failures.length > 0) {
  console.error(
    `\nestablish-responsive check failed: ${failures.length} of ${failures.length + passed} checks failed`,
  )
  for (const failure of failures) {
    console.error(`  - ${failure.label}: ${failure.message}`)
  }
  process.exit(1)
}

console.log(`\nestablish-responsive check passed: ${passed} checks`)
