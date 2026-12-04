import { describe, expect, it } from 'vitest'
import { applyCompletionEvents } from './sessionTracker'

describe('sessionTracker', () => {
  it('increments task focus count once per event', () => {
    const tasks = {
      tasks: [
        {
          id: 't1',
          title: 'Write',
          estimatedFocusSessions: 3,
          completedFocusSessions: 0,
          isDone: false,
          createdAt: 0,
          updatedAt: 0,
        },
      ],
      activeTaskId: 't1',
    }
    const events = [
      {
        kind: 'focus' as const,
        sessionId: 's1',
        completedAt: 1,
        taskId: 't1',
      },
      {
        kind: 'focus' as const,
        sessionId: 's2',
        completedAt: 2,
        taskId: 't1',
      },
    ]
    const next = applyCompletionEvents(tasks, events)
    expect(next.tasks[0]?.completedFocusSessions).toBe(2)
  })
})