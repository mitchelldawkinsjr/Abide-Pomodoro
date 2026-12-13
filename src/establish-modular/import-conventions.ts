import {
  FEATURE_MODULES,
  isFeatureId,
} from './features/index.ts'
import { SHARED_BOUNDARIES } from './shared/boundary.ts'
import type {
  FeatureId,
  FeatureModule,
  ImportDecision,
  ImportDecisionCode,
} from './types.ts'

/**
 * Import conventions for feature modules.
 *
 * Allowed from feature code:
 * - third-party packages (`react`, `vitest`, ...)
 * - shared contract/persistence/UI boundaries through their public specifier
 * - declared feature dependencies through `@/features/<feature>`
 * - relative paths that stay inside the feature's own directory
 *
 * Forbidden:
 * - `@/features/<other>/...` deep imports, even when the dependency is declared
 * - `@/components/*`, `@/hooks/*`, `@/data/*`, or other legacy deep paths
 * - relative paths that escape the feature directory
 * - deep imports into a shared boundary (`@/lib/storage/internal`)
 */
export const IMPORT_ALIASES = {
  /** Prefix for feature public entries; append the feature id. */
  features: '@/features/',
  /** Shared data contracts. */
  contracts: '@/lib/contracts',
  /** Shared UI primitive barrel. */
  sharedUi: '@/establish-modular/shared',
} as const

/** Build the public entry specifier for a feature. */
export function featureEntrySpecifier(id: FeatureId): string {
  return `${IMPORT_ALIASES.features}${id}`
}

function decide(
  from: FeatureId,
  specifier: string,
  allowed: boolean,
  code: ImportDecisionCode,
  message: string,
  replacement?: string,
): ImportDecision {
  return replacement === undefined
    ? { from, specifier, allowed, code, message }
    : { from, specifier, allowed, code, message, replacement }
}

function isBareSpecifier(specifier: string): boolean {
  return (
    !specifier.startsWith('.') &&
    !specifier.startsWith('@/') &&
    !specifier.startsWith('src/') &&
    !specifier.startsWith('/')
  )
}

/** Resolve a relative specifier against a repo-relative file path. */
function resolveFromFile(fromFile: string, specifier: string): string {
  const segments = fromFile.split('/')
  segments.pop()
  for (const segment of specifier.split('/')) {
    if (segment === '' || segment === '.') {
      continue
    }
    if (segment === '..') {
      segments.pop()
    } else {
      segments.push(segment)
    }
  }
  return segments.join('/')
}

/** Boundaries that can be imported directly, with their stable specifiers. */
const CONSUMER_IMPORTS = SHARED_BOUNDARIES.flatMap((boundary) =>
  boundary.consumerImport === null
    ? []
    : [{ id: boundary.id, importPath: boundary.consumerImport }],
)

export interface EvaluateImportOptions {
  /** Override the registry, useful for fixture and graph tests. */
  readonly modules?: readonly FeatureModule[]
  /** Repo-relative path of the importing file, for relative-path checks. */
  readonly fromFile?: string
}

/** Evaluate one import against the feature boundaries. */
export function evaluateFeatureImport(
  from: FeatureId,
  specifier: string,
  options: EvaluateImportOptions = {},
): ImportDecision {
  if (isBareSpecifier(specifier)) {
    return decide(from, specifier, true, 'external', 'Third-party package.')
  }

  const source = (options.modules ?? FEATURE_MODULES).find(
    (module) => module.id === from,
  )
  const dependsOn = source ? source.dependsOn : []

  for (const boundary of CONSUMER_IMPORTS) {
    if (specifier === boundary.importPath) {
      const code: ImportDecisionCode =
        boundary.id === 'contracts' ? 'contracts' : 'shared-boundary'
      return decide(
        from,
        specifier,
        true,
        code,
        `Shared boundary "${boundary.id}" is available to every feature.`,
      )
    }
  }

  for (const boundary of CONSUMER_IMPORTS) {
    if (specifier.startsWith(`${boundary.importPath}/`)) {
      return decide(
        from,
        specifier,
        false,
        'shared-deep-import',
        `Deep import into shared boundary "${boundary.id}".`,
        boundary.importPath,
      )
    }
  }

  if (specifier.startsWith(IMPORT_ALIASES.features)) {
    const remainder = specifier.slice(IMPORT_ALIASES.features.length)
    const [targetId, ...tail] = remainder.split('/')
    if (tail.length > 0) {
      const replacement = isFeatureId(targetId)
        ? featureEntrySpecifier(targetId)
        : `${IMPORT_ALIASES.features}<feature>`
      return decide(
        from,
        specifier,
        false,
        'deep-feature-import',
        'Feature internals are private; import the feature public entry instead.',
        replacement,
      )
    }
    if (!isFeatureId(targetId)) {
      return decide(
        from,
        specifier,
        false,
        'unknown-feature',
        `"${targetId}" is not a registered feature.`,
      )
    }
    if (targetId === from) {
      return decide(
        from,
        specifier,
        true,
        'feature-public',
        'Self entry import; prefer relative imports inside the feature.',
      )
    }
    if (dependsOn.includes(targetId)) {
      return decide(
        from,
        specifier,
        true,
        'feature-public',
        `Declared dependency on "${targetId}".`,
      )
    }
    return decide(
      from,
      specifier,
      false,
      'undeclared-feature',
      `"${from}" does not declare "${targetId}" in dependsOn.`,
      featureEntrySpecifier(targetId),
    )
  }

  if (specifier.startsWith('.')) {
    if (options.fromFile === undefined) {
      if (specifier.startsWith('../')) {
        return decide(
          from,
          specifier,
          false,
          'relative-escape',
          'Relative import may leave the feature directory; pass fromFile for an exact check.',
          featureEntrySpecifier(from),
        )
      }
      return decide(
        from,
        specifier,
        true,
        'relative-internal',
        'Relative import inside the feature.',
      )
    }
    const resolved = resolveFromFile(options.fromFile, specifier)
    if (resolved.startsWith(`src/features/${from}/`)) {
      return decide(
        from,
        specifier,
        true,
        'relative-internal',
        'Relative import inside the feature.',
      )
    }
    return decide(
      from,
      specifier,
      false,
      'relative-escape',
      `Relative import resolves outside "src/features/${from}/".`,
      featureEntrySpecifier(from),
    )
  }

  const replacement =
    specifier === '@/components/Button'
      ? IMPORT_ALIASES.sharedUi
      : featureEntrySpecifier(from)
  return decide(
    from,
    specifier,
    false,
    'legacy-path',
    'Legacy or deep path outside the module boundary.',
    replacement,
  )
}
