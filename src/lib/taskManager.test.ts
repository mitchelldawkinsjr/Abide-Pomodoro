import { describe, expect, it } from 'vitest'
import {
  addTask,
  deleteTask,
  setActiveTask,
  updateTask,
} from './taskManager'

describe('taskManager', () => {
  const empty = { tasks: [], activeTaskId: null as string | null }

  it('adds and updates tasks', () => {
    const s1 = addTask(empty, 'Prayer', 2)
    expect(s1.tasks).toHaveLength(1)
    expect(s1.tasks[0]?.title).toBe('Prayer')
    const id = s1.tasks[0]!.id
    const s2 = updateTask(s1, id, { title: 'Morning prayer' })
    expect(s2.tasks[0]?.title).toBe('Morning prayer')
  })

  it('selects active task and clears on delete', () => {
    const s1 = addTask(empty, 'Read', null)
    const id = s1.tasks[0]!.id
    const s2 = setActiveTask(s1, id)
    expect(s2.activeTaskId).toBe(id)
    const s3 = deleteTask(s2, id)
    expect(s3.activeTaskId).toBeNull()
    expect(s3.tasks).toHaveLength(0)
  })
})