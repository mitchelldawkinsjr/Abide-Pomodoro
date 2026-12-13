import type { FeatureId, FeatureModule } from '../types.ts'
import { artworkModule } from './artwork/module.ts'
import { breathingModule } from './breathing/module.ts'
import { scriptureModule } from './scripture/module.ts'
import { settingsModule } from './settings/module.ts'
import { shellModule } from './shell/module.ts'
import { tasksModule } from './tasks/module.ts'
import { timerModule } from './timer/module.ts'

/**
 * Canonical feature registry.
 *
 * Each entry declares a feature's owner, canonical directory and public entry,
 * the features it may import, and the shared boundaries it consumes. Feature
 * manifests never import each other; this aggregator is their only join point.
 */
export const FEATURE_MODULES: readonly FeatureModule[] = [
  shellModule,
  timerModule,
  tasksModule,
  scriptureModule,
  breathingModule,
  artworkModule,
  settingsModule,
]

const FEATURE_ID_SET: ReadonlySet<string> = new Set(
  FEATURE_MODULES.map((module) => module.id),
)

/** Feature ids in registry order. */
export const FEATURE_IDS: readonly FeatureId[] = FEATURE_MODULES.map(
  (module) => module.id,
)

/** Public entries keyed by feature id for programmatic lookups. */
export const FEATURE_ENTRIES: Readonly<Record<FeatureId, string>> = {
  shell: shellModule.entry,
  timer: timerModule.entry,
  tasks: tasksModule.entry,
  scripture: scriptureModule.entry,
  breathing: breathingModule.entry,
  artwork: artworkModule.entry,
  settings: settingsModule.entry,
}

/** Look up a module manifest by id. */
export const FEATURE_MODULE_BY_ID: Readonly<Record<FeatureId, FeatureModule>> = {
  shell: shellModule,
  timer: timerModule,
  tasks: tasksModule,
  scripture: scriptureModule,
  breathing: breathingModule,
  artwork: artworkModule,
  settings: settingsModule,
}

/** Narrow an arbitrary string to a registered feature id. */
export function isFeatureId(value: string): value is FeatureId {
  return FEATURE_ID_SET.has(value)
}
