import type {
  ArchitectureIssue,
  FeatureId,
  FeatureModule,
} from './types.ts'

/**
 * Find dependency cycles in the feature graph.
 *
 * Returns each cycle as a path whose first and last ids are the same, for
 * example `['timer', 'artwork', 'timer']`. Cycles are de-duplicated by their
 * member set so a graph with multiple entry points reports each loop once.
 */
export function findDependencyCycles(
  modules: readonly FeatureModule[],
): string[][] {
  const byId = new Map<FeatureId, FeatureModule>()
  for (const module of modules) {
    byId.set(module.id, module)
  }

  const visited = new Set<string>()
  const stack: string[] = []
  const cycles: string[][] = []
  const reported = new Set<string>()

  const visit = (id: FeatureId): void => {
    const cycleStart = stack.indexOf(id)
    if (cycleStart !== -1) {
      const cycle = [...stack.slice(cycleStart), id]
      const key = [...new Set(cycle)].sort().join('>')
      if (!reported.has(key)) {
        reported.add(key)
        cycles.push(cycle)
      }
      return
    }
    if (visited.has(id)) {
      return
    }
    visited.add(id)
    stack.push(id)
    const module = byId.get(id)
    if (module) {
      for (const dependency of module.dependsOn) {
        visit(dependency)
      }
    }
    stack.pop()
  }

  for (const module of modules) {
    visit(module.id)
  }
  return cycles
}

/**
 * Validate the feature registry: unique ids, known dependencies, no
 * self-dependencies, and an acyclic dependency graph.
 */
export function validateFeatureGraph(
  modules: readonly FeatureModule[],
): ArchitectureIssue[] {
  const issues: ArchitectureIssue[] = []
  const knownIds = new Set<FeatureId>(modules.map((module) => module.id))
  const seen = new Set<FeatureId>()

  for (const module of modules) {
    if (seen.has(module.id)) {
      issues.push({
        code: 'duplicate-module',
        message: `Duplicate feature id "${module.id}".`,
        moduleId: module.id,
      })
    }
    seen.add(module.id)

    for (const dependency of module.dependsOn) {
      if (dependency === module.id) {
        issues.push({
          code: 'self-dependency',
          message: `"${module.id}" depends on itself.`,
          moduleId: module.id,
        })
      } else if (!knownIds.has(dependency)) {
        issues.push({
          code: 'unknown-dependency',
          message: `"${module.id}" depends on unregistered feature "${dependency}".`,
          moduleId: module.id,
        })
      }
    }
  }

  for (const cycle of findDependencyCycles(modules)) {
    issues.push({
      code: 'dependency-cycle',
      message: `Dependency cycle: ${cycle.join(' -> ')}`,
    })
  }

  return issues
}

const IMPORT_PATTERNS = [
  // `import x, { y } from 'a'`, `export * from 'a'`; the clause may span lines
  /\b(?:import|export)\b(?:\s+type\b)?\s*(?:[\w$]+\s*,?\s*)?(?:\{[^{}'"]*\}|\*(?:\s*as\s+[\w$]+)?)?\s*\bfrom\s*['"]([^'"]+)['"]/g,
  // side-effect import at statement start: `import 'a'`
  /^\s*import\s*['"]([^'"]+)['"]/gm,
  // dynamic import: `import('a')`, not the tail of `shared-deep-import`
  /(?<![\w$-])import\s*\(\s*['"]([^'"]+)['"]\s*\)/g,
]

/** Characters after which a `/` starts a regular expression, not division. */
const REGEX_PREFIX_CHARS = new Set([
  '(',
  '[',
  '{',
  ',',
  ';',
  ':',
  '=',
  '!',
  '&',
  '|',
  '?',
  '+',
  '-',
  '*',
  '%',
  '^',
  '~',
  '<',
  '>',
])

function endsWithRegexKeyword(text: string): boolean {
  return (
    /(?:^|[^\w$])(case|delete|do|else|in|instanceof|new|of|return|throw|typeof|void|yield)\s*$/.test(
      text,
    )
  )
}

function isRegexStart(text: string): boolean {
  const trimmed = text.trimEnd()
  if (trimmed === '') {
    return true
  }
  const previous = trimmed[trimmed.length - 1]
  return REGEX_PREFIX_CHARS.has(previous) || endsWithRegexKeyword(trimmed)
}

/** Remove line and block comments without disturbing quoted or regex content. */
function stripComments(source: string): string {
  let result = ''
  let quote: string | null = null
  let inRegex = false
  let inCharClass = false
  let index = 0
  while (index < source.length) {
    const char = source[index]
    const next = source[index + 1]
    if (inRegex) {
      result += char
      if (char === '\\' && index + 1 < source.length) {
        result += next
        index += 2
        continue
      }
      if (char === '[') {
        inCharClass = true
      } else if (char === ']') {
        inCharClass = false
      } else if (char === '/' && !inCharClass) {
        inRegex = false
        let flagIndex = index + 1
        while (flagIndex < source.length && /[a-z]/i.test(source[flagIndex])) {
          result += source[flagIndex]
          flagIndex += 1
        }
        index = flagIndex
        continue
      }
      index += 1
      continue
    }
    if (quote !== null) {
      result += char
      if (char === '\\' && index + 1 < source.length) {
        result += next
        index += 2
        continue
      }
      if (char === quote) {
        quote = null
      }
      index += 1
      continue
    }
    if (char === '"' || char === "'" || char === '`') {
      quote = char
      result += char
      index += 1
      continue
    }
    if (char === '/' && next === '/') {
      while (index < source.length && source[index] !== '\n') {
        index += 1
      }
      continue
    }
    if (char === '/' && next === '*') {
      index += 2
      while (
        index < source.length &&
        !(source[index] === '*' && source[index + 1] === '/')
      ) {
        index += 1
      }
      index += 2
      continue
    }
    if (char === '/' && isRegexStart(result)) {
      inRegex = true
      inCharClass = false
      result += char
      index += 1
      continue
    }
    result += char
    index += 1
  }
  return result
}

/** Extract unique import specifiers from TypeScript/JavaScript source. */
export function scanImportSpecifiers(source: string): string[] {
  const found = new Set<string>()
  const code = stripComments(source)
  for (const pattern of IMPORT_PATTERNS) {
    for (const match of code.matchAll(pattern)) {
      found.add(match[1])
    }
  }
  return [...found]
}
