/**
 * Modular architecture entry point.
 *
 * Exposes the feature registry, workstream ownership, shared boundaries,
 * import conventions, and graph validation. This barrel is dependency-free at
 * runtime so both the app and `tests/establish-modular-check.mjs` can load it.
 *
 * The shared UI barrel is separate: import it from
 * `@/establish-modular/shared` so this module never pulls React.
 */
export type * from './types.ts'
export * from './workstreams.ts'
export * from './features/index.ts'
export * from './shared/boundary.ts'
export * from './import-conventions.ts'
export * from './boundaries.ts'
