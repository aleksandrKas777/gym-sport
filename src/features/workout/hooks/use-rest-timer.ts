import { useEffect, useState } from 'react'
import { toast } from 'sonner'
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

const requestNotificationPermission = () => {
  if (typeof Notification === 'undefined') return
  if (Notification.permission !== 'default') return
  Notification.requestPermission().catch(() => undefined)
}

const notifyRestFinished = async () => {
  if (typeof navigator.vibrate === 'function') {
    navigator.vibrate([200, 100, 200])
  }

  toast.success('Отдых закончился', {
    description: 'Пора к следующему подходу',
  })

  if (typeof Notification === 'undefined') return
  if (Notification.permission !== 'granted') return
  if (document.visibilityState === 'visible') return

  try {
    const registration = await navigator.serviceWorker.getRegistration()
    if (!registration) return
    await registration.showNotification('Отдых закончился', {
      body: 'Пора к следующему подходу',
      tag: 'rest-timer',
      icon: `${import.meta.env.BASE_URL}pwa-192x192.png`,
    })
  } catch {
    // Уведомления могут быть недоступны — таймер продолжает работать.
  }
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
      () => {
        setRest(null)
        void notifyRestFinished()
      },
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
    requestNotificationPermission()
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
