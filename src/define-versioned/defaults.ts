import type {
  ArtworkJourneyProgressContract,
  ArtworkManifestContract,
  BreathingPreferencesContract,
  CompletedSessionsContract,
  SettingsContract,
  TasksContract,
} from './types'
import { SCHEMA_VERSION } from './types'

/**
 * Canonical documents used when no persisted value exists yet and as the
 * reference shape in contract tests. Defaults must always validate.
 *
 * Scripture entries have no default document: the bundled WEB catalog in
 * `src/data/scripturePassages.ts` is the single source of that content.
 */

export const DEFAULT_SETTINGS: SettingsContract = {
  schemaVersion: SCHEMA_VERSION,
  durations: {
    focusMinutes: 25,
    shortBreakMinutes: 5,
    longBreakMinutes: 15,
    focusSessionsPerJourney: 4,
  },
  soundEnabled: true,
  breathingEnabled: true,
  selectedArtworkId: 'nature-1',
  wakeLockEnabled: false,
}

export const EMPTY_TASKS: TasksContract = {
  schemaVersion: SCHEMA_VERSION,
  tasks: [],
  activeTaskId: null,
}

export const EMPTY_COMPLETED_SESSIONS: CompletedSessionsContract = {
  schemaVersion: SCHEMA_VERSION,
  sessions: [],
}

export const DEFAULT_BREATHING_PREFERENCES: BreathingPreferencesContract = {
  schemaVersion: SCHEMA_VERSION,
  phaseSeconds: 4,
  rounds: 4,
}

/**
 * The bundled artwork set. The `id`, `title`, and `segmentCount` values must
 * match `src/data/artworkCatalog.ts`; the contract test asserts parity so the
 * manifest cannot drift from the rendered catalog.
 */
export const DEFAULT_ARTWORK_MANIFEST: ArtworkManifestContract = {
  schemaVersion: SCHEMA_VERSION,
  manifestVersion: '1.0.0',
  artworks: [
    {
      id: 'nature-1',
      title: 'Morning over still waters',
      segmentCount: 4,
      sourcePath: 'src/components/artwork/MorningWatersArt.tsx',
      credit: 'Original artwork (MIT)',
    },
    {
      id: 'nature-2',
      title: 'Cedar meadow path',
      segmentCount: 4,
      sourcePath: 'src/components/artwork/CedarMeadowArt.tsx',
      credit: 'Original artwork (MIT)',
    },
  ],
}

export const DEFAULT_ARTWORK_JOURNEY_PROGRESS: ArtworkJourneyProgressContract = {
  schemaVersion: SCHEMA_VERSION,
  artworkId: 'nature-1',
  earnedSegments: 0,
  pendingSegments: 0,
}
