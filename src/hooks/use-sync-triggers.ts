import { useEffect } from 'react'
import { AUTO_SYNC_INTERVAL_MS, autoSync } from '@/lib/sync/auto'

/**
 * Синхронизация по событиям: старт, возврат сети, возврат на вкладку
 * и периодический опрос раз в 5 минут, пока приложение открыто.
 */
export const useSyncTriggers = (enabled: boolean): void => {
  useEffect(() => {
    if (!enabled) return

    void autoSync()

    const handleOnline = () => {
      void autoSync({ force: true })
    }
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') void autoSync()
    }
    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void autoSync({ force: true })
      }
    }, AUTO_SYNC_INTERVAL_MS)

    window.addEventListener('online', handleOnline)
    document.addEventListener('visibilitychange', handleVisibility)

    return () => {
      window.clearInterval(interval)
      window.removeEventListener('online', handleOnline)
      document.removeEventListener('visibilitychange', handleVisibility)
    }
  }, [enabled])
}
