import type { FeatureModule } from '../../types.ts'

/** Composition root: app chrome, routes, and the screen that wires features. */
export const shellModule = {
  id: 'shell',
  title: 'Application shell',
  owner: 'M0',
  description:
    'Owns responsive chrome, routing, the composed focus screen, installer prompts, and service-worker update UI. It may compose every feature through public entries; features must never import the shell.',
  directory: 'src/features/shell',
  entry: 'src/features/shell/index.ts',
  currentPaths: [
    'src/App.tsx',
    'src/components/AppShell.tsx',
    'src/components/FocusExperience.tsx',
    'src/components/FullscreenView.tsx',
    'src/components/InstallGuide.tsx',
    'src/components/ServiceWorkerUpdate.tsx',
    'src/pages/HomePage.tsx',
  ],
  dependsOn: [
    'timer',
    'tasks',
    'scripture',
    'breathing',
    'artwork',
    'settings',
  ],
  usesShared: ['contracts', 'shared-ui', 'storage', 'design-tokens'],
} as const satisfies FeatureModule
