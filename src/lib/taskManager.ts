import type { Task, TaskState } from './contracts'

export function createTaskId(): string {
  return `task-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`
}

export function createTask(title: string, estimatedFocusSessions: number | null = null): Task {
  const now = Date.now()
  return {
    id: createTaskId(),
    title: title.trim(),
    estimatedFocusSessions,
    completedFocusSessions: 0,
    isDone: false,
    createdAt: now,
    updatedAt: now,
  }
}

export function addTask(state: TaskState, title: string, estimated: number | null): TaskState {
  const task = createTask(title, estimated)
  return { ...state, tasks: [...state.tasks, task] }
}

export function updateTask(
  state: TaskState,
  taskId: string,
  patch: Partial<Pick<Task, 'title' | 'estimatedFocusSessions' | 'isDone'>>,
): TaskState {
  return {
    ...state,
    tasks: state.tasks.map((t) =>
      t.id === taskId
        ? {
            ...t,
            ...patch,
            title: patch.title !== undefined ? patch.title.trim() : t.title,
            updatedAt: Date.now(),
          }
        : t,
    ),
  }
}

export function deleteTask(state: TaskState, taskId: string): TaskState {
  return {
    tasks: state.tasks.filter((t) => t.id !== taskId),
    activeTaskId: state.activeTaskId === taskId ? null : state.activeTaskId,
  }
}

export function setActiveTask(state: TaskState, taskId: string | null): TaskState {
  if (taskId !== null && !state.tasks.some((t) => t.id === taskId && !t.isDone)) {
    return state
  }
  return { ...state, activeTaskId: taskId }
}

export function getActiveTask(state: TaskState): Task | null {
  if (!state.activeTaskId) return null
  return state.tasks.find((t) => t.id === state.activeTaskId) ?? null
}