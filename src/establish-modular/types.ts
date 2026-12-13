/**
 * Types for the modular feature architecture.
 *
 * This module is intentionally type-only so it can be loaded by plain Node
 * (type stripping) as well as by TypeScript and Vite.
 */

/** SEOS milestone that owns a module or shared boundary. */
export type WorkstreamId = 'M0' | 'M1' | 'M2' | 'M3' | 'M4'

/** A vertically sliced product feature with one public entry point. */
export type FeatureId =
  | 'shell'
  | 'timer'
  | 'tasks'
  | 'scripture'
  | 'breathing'
  | 'artwork'
  | 'settings'

/** Cross-cutting concerns every feature may consume without owning. */
export type SharedBoundaryId =
  | 'contracts'
  | 'shared-ui'
  | 'storage'
  | 'design-tokens'

/**
 * Boundary manifest for one feature module.
 *
 * Feature code lives under `directory` and is imported by other modules only
 * through `entry`. `currentPaths` records where the behaviour lives today so
 * the architecture stays truthful while streams migrate the legacy layout.
 */
export interface FeatureModule {
  readonly id: FeatureId
  readonly title: string
  readonly owner: WorkstreamId
  readonly description: string
  /** Canonical root once the feature is migrated, e.g. `src/features/timer`. */
  readonly directory: string
  /** Public entry other modules may import, e.g. `src/features/timer/index.ts`. */
  readonly entry: string
  /** Legacy implementation files owned by this module today. */
  readonly currentPaths: readonly string[]
  /**
   * Other feature modules this module may import through their public entry.
   * Empty for leaf features so they can be implemented independently.
   */
  readonly dependsOn: readonly FeatureId[]
  /** Shared boundaries this module is allowed to consume. */
  readonly usesShared: readonly SharedBoundaryId[]
}

/** Summary of a workstream and the area it owns. */
export interface WorkstreamSummary {
  readonly id: WorkstreamId
  readonly title: string
  readonly owns: string
}

/** A UI primitive promoted to the shared component boundary. */
export interface SharedComponentBoundary {
  readonly id: string
  readonly exportName: string
  /** Implementation file that backs the export. */
  readonly source: string
  /** Import specifier feature code must use. */
  readonly consumerImport: string
  readonly owner: WorkstreamId
  readonly purpose: string
}

/** A cross-cutting module or global asset features may depend on. */
export interface SharedBoundary {
  readonly id: SharedBoundaryId
  readonly label: string
  /**
   * Import specifier feature code should use, or `null` when the boundary is
   * global (for example CSS design tokens).
   */
  readonly consumerImport: string | null
  /** Files that implement the boundary. */
  readonly sourcePaths: readonly string[]
  readonly owner: WorkstreamId
  readonly description: string
}

/** Outcome categories for an evaluated feature import. */
export type ImportDecisionCode =
  | 'external'
  | 'contracts'
  | 'shared-boundary'
  | 'feature-public'
  | 'relative-internal'
  | 'legacy-path'
  | 'deep-feature-import'
  | 'shared-deep-import'
  | 'undeclared-feature'
  | 'unknown-feature'
  | 'relative-escape'

/** Result of checking one import against the module boundaries. */
export interface ImportDecision {
  readonly from: FeatureId
  readonly specifier: string
  readonly allowed: boolean
  readonly code: ImportDecisionCode
  readonly message: string
  /** Suggested replacement import when the decision is rejected. */
  readonly replacement?: string
}

/** A problem found while validating the feature dependency graph. */
export interface ArchitectureIssue {
  readonly code:
    | 'duplicate-module'
    | 'unknown-dependency'
    | 'self-dependency'
    | 'dependency-cycle'
  readonly message: string
  readonly moduleId?: FeatureId
}
