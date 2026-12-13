import type { FeatureModule } from '../../types.ts'

/**
 * Tasks feature: task list, active task selection, and completion accounting.
 * Consumes timer completion events through the shared contract.
 */
export const tasksModule = {
  id: 'tasks',
  title: 'Tasks',
  owner: 'M1',
  description:
    'Owns task creation, active task selection, and per-task completed focus counts. Credits a task when a focus completion event is applied, never by coercing the timer.',
  directory: 'src/features/tasks',
  entry: 'src/features/tasks/index.ts',
  currentPaths: [
    'src/lib/taskManager.ts',
    'src/lib/sessionTracker.ts',
    'src/components/TaskList.tsx',
  ],
  dependsOn: [],
  usesShared: ['contracts', 'shared-ui', 'storage', 'design-tokens'],
} as const satisfies FeatureModule
