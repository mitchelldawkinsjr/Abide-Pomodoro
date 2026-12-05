import {
  DEFAULT_BREATHING,
  type BreathingConfig,
  type BreathingRuntimeState,
  type TimerPhase,
  type TimerSessionState,
} from '@/lib/contracts'
import { getRunningPhase, getRemainingMs } from '@/lib/pomodoroState'
import {
  createInitialBreathing,
  pauseBreathing,
  reconcileBreathingAfterWake,
  resumeBreathing,
  skipBreathing,
  startBreathing,
  syncBreathingToBreakDeadline,
  tickBreathing,
} from '@/lib/breathingEngine'
import { useCallback, useEffect, useRef, useState } from 'react'

export type UseBreakTimerOptions = {
  breathingEnabled: boolean
  config?: BreathingConfig
}

function isBreakPhase(phase: TimerPhase): boolean {
  return phase === 'shortBreak' || phase === 'longBreak'
}

export function useBreakTimer(
  timer: TimerSessionState,
  nowMs: number,
  options: UseBreakTimerOptions,
) {
  const config = options.config ?? DEFAULT_BREATHING
  const [breathing, setBreathing] = useState<BreathingRuntimeState>(createInitialBreathing)
  const breathingRef = useRef(breathing)
  const prevPhaseRef = useRef(timer.phase)

  useEffect(() => {
    breathingRef.current = breathing
  }, [breathing])

  const breakEndsAt =
    isBreakPhase(timer.phase) && timer.deadlineAt !== null ? timer.deadlineAt : null
  const breakRemainingMs =
    isBreakPhase(timer.phase) && timer.deadlineAt !== null
      ? getRemainingMs(timer, nowMs)
      : 0

  const resetBreathing = useCallback(() => {
    setBreathing(createInitialBreathing())
  }, [])

  useEffect(() => {
    const prev = prevPhaseRef.current
    prevPhaseRef.current = timer.phase

    const enteredBreak = isBreakPhase(timer.phase) && !isBreakPhase(prev)
    const leftBreak = !isBreakPhase(timer.phase) && isBreakPhase(prev)

    if (leftBreak || timer.phase === 'idle' || timer.phase === 'focus' || timer.phase === 'ready') {
      queueMicrotask(() => { setBreathing(createInitialBreathing()); })
      return
    }

    if (enteredBreak && options.breathingEnabled) {
      const now = Date.now()
      queueMicrotask(() => { setBreathing(startBreathing(now, config)); })
      return
    }

    if (timer.phase === 'paused' && timer.pausedFromPhase && isBreakPhase(timer.pausedFromPhase)) {
      queueMicrotask(() => {
        setBreathing((current) => pauseBreathing(current, nowMs))
      })
      return
    }

    if (prev === 'paused' && isBreakPhase(timer.phase)) {
      queueMicrotask(() => {
        setBreathing((current) => resumeBreathing(current, nowMs))
      })
    }
  }, [timer.phase, timer.pausedFromPhase, options.breathingEnabled, config, nowMs])

  useEffect(() => {
    if (!breathing.isActive || !isBreakPhase(timer.phase)) return
    const id = window.setInterval(() => {
      const now = Date.now()
      setBreathing((current) => {
        let next = reconcileBreathingAfterWake(current, now, config)
        next = tickBreathing(next, now, config)
        next = syncBreathingToBreakDeadline(next, breakEndsAt, now)
        return next
      })
    }, 200)
    return () => { window.clearInterval(id); }
  }, [breathing.isActive, timer.phase, breakEndsAt, config])

  const running = getRunningPhase(timer)
  const onBreak =
    running === 'shortBreak' || running === 'longBreak' || (timer.phase === 'paused' && timer.pausedFromPhase && isBreakPhase(timer.pausedFromPhase))

  const skipBreathingAction = useCallback(() => {
    setBreathing((s) => skipBreathing(s))
  }, [])

  return {
    breathing,
    breakRemainingMs,
    onBreak: Boolean(onBreak),
    skipBreathing: skipBreathingAction,
    resetBreathing,
  }
}