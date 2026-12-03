import { useEffect, useState } from 'react'
import { nowMilliseconds } from '@/lib/datetime'

const DEFAULT_REST_SECONDS = 90
const REST_STEP_SECONDS = 30

export type RestTimer = {
  exerciseId: string
  left: number
  total: number
}

type RestState = {
  exerciseId: string
  endsAt: number
  total: number
}

export const useRestTimer = () => {
  const [now, setNow] = useState(() => nowMilliseconds())
  const [rest, setRest] = useState<RestState | null>(null)

  useEffect(() => {
    const tick = () => setNow(nowMilliseconds())
    const interval = window.setInterval(tick, 1000)

    const sync = () => {
      if (document.visibilityState === 'visible') tick()
    }

    window.addEventListener('focus', sync)
    document.addEventListener('visibilitychange', sync)

    return () => {
      window.clearInterval(interval)
      window.removeEventListener('focus', sync)
      document.removeEventListener('visibilitychange', sync)
    }
  }, [])

  useEffect(() => {
    if (!rest) return

    const timeout = window.setTimeout(
      () => setRest(null),
      Math.max(0, rest.endsAt - nowMilliseconds()),
    )

    return () => window.clearTimeout(timeout)
  }, [rest])

  const left = rest
    ? Math.max(0, Math.ceil((rest.endsAt - now) / 1000))
    : 0

  const activeRest: RestTimer | null =
    rest && left > 0
      ? { exerciseId: rest.exerciseId, left, total: rest.total }
      : null

  const startRest = (exerciseId: string) => {
    setRest({
      exerciseId,
      endsAt: nowMilliseconds() + DEFAULT_REST_SECONDS * 1000,
      total: DEFAULT_REST_SECONDS,
    })
  }

  const extendRest = (exerciseId: string) => {
    setRest((current) => {
      if (!current || current.exerciseId !== exerciseId) return current
      if (current.endsAt <= nowMilliseconds()) return current
      return {
        ...current,
        endsAt: current.endsAt + REST_STEP_SECONDS * 1000,
        total: current.total + REST_STEP_SECONDS,
      }
    })
  }

  const clearRest = () => setRest(null)

  return { now, rest: activeRest, startRest, extendRest, clearRest }
}
