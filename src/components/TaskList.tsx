import { Button } from '@/components/Button'
import {
  addTask,
  deleteTask,
  setActiveTask,
  updateTask,
} from '@/lib/taskManager'
import type { TaskState } from '@/lib/contracts'
import { useState } from 'react'

export interface TaskListProps {
  tasks: TaskState
  onChange: (tasks: TaskState) => void
  timerPhase: string
}

export function TaskList({ tasks, onChange, timerPhase }: TaskListProps) {
  const [title, setTitle] = useState('')
  const [estimate, setEstimate] = useState('')
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editTitle, setEditTitle] = useState('')

  const canSelect = timerPhase === 'idle' || timerPhase === 'ready' || timerPhase === 'paused'

  const handleAdd = (e: React.SubmitEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!title.trim()) return
    const est = estimate.trim() ? parseInt(estimate, 10) : null
    onChange(addTask(tasks, title, Number.isFinite(est) ? est : null))
    setTitle('')
    setEstimate('')
  }

  return (
    <section
      className="w-full max-w-lg rounded-[var(--radius-abide)] border border-abide-sage/25 bg-white/60 p-6 shadow-[var(--shadow-abide-soft)]"
      aria-labelledby="tasks-heading"
    >
      <h2
        id="tasks-heading"
        className="font-[family-name:var(--font-abide-serif)] text-xl font-semibold text-abide-forest"
      >
        Tasks
      </h2>
      <form onSubmit={handleAdd} className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-end">
        <label className="flex flex-1 flex-col gap-1 text-left text-sm text-abide-moss">
          Title
          <input
            type="text"
            value={title}
            onChange={(e) => { setTitle(e.target.value); }}
            className="rounded-lg border border-abide-sage/30 bg-abide-cream/50 px-3 py-2 text-abide-forest"
            placeholder="What are you focusing on?"
          />
        </label>
        <label className="flex w-full flex-col gap-1 text-left text-sm text-abide-moss sm:w-28">
          Est. sessions
          <input
            type="number"
            min={1}
            value={estimate}
            onChange={(e) => { setEstimate(e.target.value); }}
            className="rounded-lg border border-abide-sage/30 bg-abide-cream/50 px-3 py-2 text-abide-forest"
            placeholder="—"
          />
        </label>
        <Button type="submit" variant="secondary">
          Add
        </Button>
      </form>

      <ul className="mt-6 space-y-3 text-left">
        {tasks.tasks.length === 0 && (
          <li className="text-sm text-abide-moss/80">No tasks yet — optional for your journey.</li>
        )}
        {tasks.tasks.map((task) => (
          <li
            key={task.id}
            className={[
              'rounded-lg border px-3 py-3',
              tasks.activeTaskId === task.id
                ? 'border-abide-gold/50 bg-abide-mist/50'
                : 'border-abide-sage/20 bg-white/50',
            ].join(' ')}
          >
            {editingId === task.id ? (
              <form
                className="flex flex-col gap-2 sm:flex-row"
                onSubmit={(e) => {
                  e.preventDefault()
                  onChange(updateTask(tasks, task.id, { title: editTitle }))
                  setEditingId(null)
                }}
              >
                <input
                  type="text"
                  value={editTitle}
                  onChange={(e) => { setEditTitle(e.target.value); }}
                  className="flex-1 rounded-lg border border-abide-sage/30 px-2 py-1"
                  autoFocus
                />
                <Button type="submit" variant="primary">
                  Save
                </Button>
                <Button type="button" variant="ghost" onClick={() => { setEditingId(null); }}>
                  Cancel
                </Button>
              </form>
            ) : (
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p
                    className={[
                      'font-medium text-abide-forest',
                      task.isDone ? 'line-through opacity-60' : '',
                    ].join(' ')}
                  >
                    {task.title}
                  </p>
                  <p className="text-xs text-abide-moss">
                    {task.completedFocusSessions}
                    {task.estimatedFocusSessions != null
                      ? ` / ${String(task.estimatedFocusSessions)}`
                      : ''}{' '}
                    focus sessions
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    variant="ghost"
                    disabled={!canSelect || task.isDone}
                    onClick={() => { onChange(setActiveTask(tasks, task.id)); }}
                    aria-pressed={tasks.activeTaskId === task.id}
                  >
                    {tasks.activeTaskId === task.id ? 'Active' : 'Select'}
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => {
                      setEditingId(task.id)
                      setEditTitle(task.title)
                    }}
                  >
                    Edit
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => { onChange(updateTask(tasks, task.id, { isDone: !task.isDone })); }
                    }
                  >
                    {task.isDone ? 'Undo' : 'Done'}
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => { onChange(deleteTask(tasks, task.id)); }}
                  >
                    Delete
                  </Button>
                </div>
              </div>
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}