import type { ContractDocument, ContractId } from './types'
import { CONTRACT_VERSIONS, contractSchemaPath } from './versions'
import {
  parseArtworkJourneyProgress,
  parseArtworkManifest,
  parseBreathingPreferences,
  parseCompletedSessions,
  parseScriptureEntries,
  parseSettings,
  parseTasks,
  type ValidationResult,
} from './validate'

export interface ContractDefinition<K extends ContractId> {
  id: K
  version: number
  /** Repo-relative path to the published JSON Schema document. */
  schemaPath: string
  parse: (input: unknown) => ValidationResult<ContractDocument<K>>
}

/**
 * Single lookup used by persistence, import/export, and tests. Keep this
 * exhaustive: every `ContractId` must appear here.
 */
export const CONTRACT_REGISTRY: { [K in ContractId]: ContractDefinition<K> } = {
  settings: {
    id: 'settings',
    version: CONTRACT_VERSIONS.settings,
    schemaPath: contractSchemaPath('settings'),
    parse: parseSettings,
  },
  tasks: {
    id: 'tasks',
    version: CONTRACT_VERSIONS.tasks,
    schemaPath: contractSchemaPath('tasks'),
    parse: parseTasks,
  },
  completedSessions: {
    id: 'completedSessions',
    version: CONTRACT_VERSIONS.completedSessions,
    schemaPath: contractSchemaPath('completedSessions'),
    parse: parseCompletedSessions,
  },
  scriptureEntries: {
    id: 'scriptureEntries',
    version: CONTRACT_VERSIONS.scriptureEntries,
    schemaPath: contractSchemaPath('scriptureEntries'),
    parse: parseScriptureEntries,
  },
  breathingPreferences: {
    id: 'breathingPreferences',
    version: CONTRACT_VERSIONS.breathingPreferences,
    schemaPath: contractSchemaPath('breathingPreferences'),
    parse: parseBreathingPreferences,
  },
  artworkManifest: {
    id: 'artworkManifest',
    version: CONTRACT_VERSIONS.artworkManifest,
    schemaPath: contractSchemaPath('artworkManifest'),
    parse: parseArtworkManifest,
  },
  artworkJourneyProgress: {
    id: 'artworkJourneyProgress',
    version: CONTRACT_VERSIONS.artworkJourneyProgress,
    schemaPath: contractSchemaPath('artworkJourneyProgress'),
    parse: parseArtworkJourneyProgress,
  },
}
