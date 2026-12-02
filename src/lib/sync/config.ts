import { z } from 'zod'
import { deleteMeta, getMeta, setMeta } from '@/lib/db/repositories'
import { nowIso } from '@/lib/datetime'

export const syncConfigSchema = z.object({
  endpoint: z.string().url('Укажи корректный URL веб-приложения'),
  token: z.string().min(8, 'Токен слишком короткий'),
  deviceId: z.string().min(1),
})
export type SyncConfig = z.infer<typeof syncConfigSchema>

const ENDPOINT_KEY = 'sync.endpoint'
const TOKEN_KEY = 'sync.token'
const DEVICE_ID_KEY = 'sync.deviceId'
const LAST_REV_KEY = 'sync.lastRev'
const CONNECTED_AT_KEY = 'sync.connectedAt'
const LAST_SYNCED_AT_KEY = 'sync.lastSyncedAt'

const createDeviceId = (): string => crypto.randomUUID()

export const getSyncConfig = async (): Promise<SyncConfig | null> => {
  const [endpoint, token, deviceId] = await Promise.all([
    getMeta<string>(ENDPOINT_KEY),
    getMeta<string>(TOKEN_KEY),
    getMeta<string>(DEVICE_ID_KEY),
  ])

  const parsed = syncConfigSchema.safeParse({ endpoint, token, deviceId })
  return parsed.success ? parsed.data : null
}

export const saveSyncConfig = async (config: SyncConfig): Promise<void> => {
  await Promise.all([
    setMeta(ENDPOINT_KEY, config.endpoint),
    setMeta(TOKEN_KEY, config.token),
    setMeta(DEVICE_ID_KEY, config.deviceId),
    setMeta(CONNECTED_AT_KEY, nowIso()),
  ])
}

export const clearSyncConfig = async (): Promise<void> => {
  await Promise.all([
    deleteMeta(ENDPOINT_KEY),
    deleteMeta(TOKEN_KEY),
    deleteMeta(DEVICE_ID_KEY),
    deleteMeta(LAST_REV_KEY),
    deleteMeta(CONNECTED_AT_KEY),
    deleteMeta(LAST_SYNCED_AT_KEY),
  ])
}

export const getDeviceId = async (): Promise<string> => {
  const existing = await getMeta<string>(DEVICE_ID_KEY)
  if (existing) return existing
  const deviceId = createDeviceId()
  await setMeta(DEVICE_ID_KEY, deviceId)
  return deviceId
}

export const getLastRev = async (): Promise<number> => {
  return (await getMeta<number>(LAST_REV_KEY)) ?? 0
}

export const setLastRev = async (value: number): Promise<void> => {
  await setMeta(LAST_REV_KEY, value)
}

export const getConnectedAt = async (): Promise<string | null> => {
  return (await getMeta<string>(CONNECTED_AT_KEY)) ?? null
}

export const getLastSyncedAt = async (): Promise<string | null> => {
  return (await getMeta<string>(LAST_SYNCED_AT_KEY)) ?? null
}

export const setLastSyncedAt = async (value: string): Promise<void> => {
  await setMeta(LAST_SYNCED_AT_KEY, value)
}

export const isSyncConfigured = async (): Promise<boolean> => {
  return (await getSyncConfig()) !== null
}
