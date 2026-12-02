import { useLiveQuery } from 'dexie-react-hooks'
import { Link } from '@tanstack/react-router'
import {
  Cloud,
  CloudOff,
  RefreshCw,
  TriangleAlert,
} from 'lucide-react'
import { useOnlineStatus } from '@/hooks/use-online-status'
import { countPendingChanges } from '@/lib/db/repositories'
import { zonedFromInstant } from '@/lib/datetime'
import { useSyncStore } from '@/stores/useSyncStore'
import { cn } from '@/lib/utils'

const formatTime = (iso: string | null): string => {
  if (!iso) return ''
  return zonedFromInstant(iso).toLocaleString('ru-RU', {
    hour: '2-digit',
    minute: '2-digit',
  })
}

export const SyncStatus = ({ className }: { className?: string }) => {
  const status = useSyncStore((state) => state.status)
  const lastSyncedAt = useSyncStore((state) => state.lastSyncedAt)
  const online = useOnlineStatus()
  const pending = useLiveQuery(() => countPendingChanges(), [], 0)

  const effectiveStatus = !online ? 'offline' : status

  const content = (() => {
    if (effectiveStatus === 'not-configured') {
      return {
        icon: <CloudOff size={13} />,
        text: 'Синхронизация не настроена',
        tone: 'text-subtle',
      }
    }
    if (effectiveStatus === 'offline') {
      return {
        icon: <CloudOff size={13} />,
        text: 'Офлайн',
        tone: 'text-warning',
      }
    }
    if (effectiveStatus === 'syncing') {
      return {
        icon: <RefreshCw size={13} className="animate-spin" />,
        text: 'Синхронизация…',
        tone: 'text-primary',
      }
    }
    if (effectiveStatus === 'error') {
      return {
        icon: <TriangleAlert size={13} />,
        text: 'Ошибка синхронизации',
        tone: 'text-danger',
      }
    }
    if (pending > 0) {
      return {
        icon: <Cloud size={13} />,
        text: `Не отправлено: ${pending}`,
        tone: 'text-warning',
      }
    }
    return {
      icon: <Cloud size={13} />,
      text: lastSyncedAt
        ? `Синхронизировано в ${formatTime(lastSyncedAt)}`
        : 'Синхронизировано',
      tone: 'text-subtle',
    }
  })()

  return (
    <Link
      to="/settings"
      title="Настройки синхронизации"
      className={cn(
        'flex items-center gap-1.5 rounded-full px-2 py-1 text-[9.5px] font-medium transition-colors hover:bg-white/5',
        content.tone,
        className,
      )}
    >
      {content.icon}
      <span className="truncate">{content.text}</span>
    </Link>
  )
}
