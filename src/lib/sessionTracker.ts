import type { TaskState, TimerCompletionEvent } from './contracts'

/** Apply a focus completion to the active task exactly once (event-level idempotency is in timer state). */
export function applyFocusCompletionToTasks(
  tasks: TaskState,
  event: TimerCompletionEvent,
): TaskState {
  if (event.kind !== 'focus' || !event.taskId) {
    return tasks
  }

  const task = tasks.tasks.find((t) => t.id === event.taskId)
  if (!task) return tasks

  return {
    ...tasks,
    tasks: tasks.tasks.map((t) =>
      t.id === event.taskId
        ? {
            ...t,
            completedFocusSessions: t.completedFocusSessions + 1,
            updatedAt: event.completedAt,
          }
        : t,
    ),
  }
}

export function applyCompletionEvents(
  tasks: TaskState,
  events: TimerCompletionEvent[],
): TaskState {
  return events.reduce(applyFocusCompletionToTasks, tasks)
}