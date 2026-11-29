import { useEffect } from 'react'
import { runSync } from '@/lib/sync/engine'

/**
 * Синхронизация по событиям: старт, возврат сети, возврат на вкладку
 * и периодически, пока приложение открыто.
 */
export const useSyncTriggers = (enabled: boolean): void => {
  useEffect(() => {
    if (!enabled) return

    void runSync()

    const handleOnline = () => {
      void runSync()
    }
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') void runSync()
    }
    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') void runSync()
    }, 60_000)

    window.addEventListener('online', handleOnline)
    document.addEventListener('visibilitychange', handleVisibility)

    return () => {
      window.clearInterval(interval)
      window.removeEventListener('online', handleOnline)
      document.removeEventListener('visibilitychange', handleVisibility)
    }
  }, [enabled])
}
