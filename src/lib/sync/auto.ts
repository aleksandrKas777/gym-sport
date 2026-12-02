import { countPendingChanges } from '@/lib/db/repositories'
import { instantFrom, nowMilliseconds } from '@/lib/datetime'
import { getLastSyncedAt, isSyncConfigured } from './config'
import { runSync } from './engine'

/** Автосинхронизация при событиях — не чаще раза в 5 минут. */
export const AUTO_SYNC_INTERVAL_MS = 5 * 60_000

export type AutoSyncOptions = {
  force?: boolean
}

const isOnline = (): boolean =>
  typeof navigator === 'undefined' || navigator.onLine

/**
 * Синхронизация «по возможности»:
 * - есть неотправленные изменения — синхронизируем сразу;
 * - force — игнорируем кулдаун (возврат сети, периодический опрос);
 * - иначе пропускаем, если последний синк был меньше 5 минут назад.
 */
export const autoSync = async ({
  force = false,
}: AutoSyncOptions = {}): Promise<void> => {
  if (!isOnline()) return
  if (!(await isSyncConfigured())) return

  const pending = await countPendingChanges()
  if (!force && pending === 0) {
    const lastSyncedAt = await getLastSyncedAt()
    if (
      lastSyncedAt &&
      nowMilliseconds() -
        instantFrom(lastSyncedAt).epochMilliseconds <
        AUTO_SYNC_INTERVAL_MS
    ) {
      return
    }
  }

  await runSync()
}
