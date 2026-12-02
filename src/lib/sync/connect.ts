import {
  clearLocalData,
  isOnboardingCompleted,
  queueAllLocalRecords,
  setMeta,
} from '@/lib/db/repositories'

import { ensureSeedData } from '@/lib/db/seed'
import { nowIso } from '@/lib/datetime'
import { APP_ID, SCHEMA_VERSION } from '@/lib/db/schema'
import { useSyncStore } from '@/stores/useSyncStore'
import { bootstrapTable, initTable } from './api'
import type { BootstrapData } from './schemas'
import {
  clearSyncConfig,
  getDeviceId,
  isSyncConfigured,
  saveSyncConfig,
  setLastRev,
} from './config'
import { runSync } from './engine'

export type ConnectionMode = 'init' | 'pull'

export type ConnectionCheck = {
  data: BootstrapData
  mode: ConnectionMode
}

export type ConnectOptions = {
  endpoint: string
  token: string
  mode: ConnectionMode
  onProgress?: (message: string) => void
}

export type ConnectResult = {
  pushed: number
  pulled: number
}

const totalRecords = (data: BootstrapData): number =>
  data.counts.exercises +
  data.counts.workouts +
  data.counts.workoutExercises +
  data.counts.sets

export const inspectTable = async (
  endpoint: string,
  token: string,
): Promise<ConnectionCheck> => {
  const data = await bootstrapTable(endpoint, token)

  if (data.initialized) {
    if (data.appId !== APP_ID) {
      throw new Error(
        'Таблица принадлежит другому приложению. Укажи другую таблицу.',
      )
    }
    if (data.schemaVersion !== SCHEMA_VERSION) {
      throw new Error(
        `Версия структуры таблицы ${String(
          data.schemaVersion,
        )}, приложению нужна ${SCHEMA_VERSION}. Обнови Apps Script, выполни reset() и задеплой новую версию Web App.`,
      )
    }
    return { data, mode: totalRecords(data) > 0 ? 'pull' : 'init' }
  }

  if (totalRecords(data) > 0) {
    throw new Error(
      'В таблице уже есть данные, но нет метки GYM. Чтобы не перезаписать их, подключи другую таблицу.',
    )
  }

  return { data, mode: 'init' }
}

export const connectToTable = async ({
  endpoint,
  token,
  mode,
  onProgress,
}: ConnectOptions): Promise<ConnectResult> => {
  onProgress?.('Сохраняем подключение…')
  await saveSyncConfig({
    endpoint,
    token,
    deviceId: await getDeviceId(),
  })

  if (mode === 'init') {
    onProgress?.('Создаём структуру таблицы…')
    const init = await initTable(endpoint, token)
    await setLastRev(init.lastRev)
    onProgress?.('Загружаем стартовый каталог упражнений…')
    await ensureSeedData()
    await queueAllLocalRecords()
    onProgress?.('Отправляем данные в таблицу…')
    const result = await runSync({ pushOnly: true })
    if (!result.ok) {
      throw new Error(result.error ?? 'Не удалось отправить данные')
    }
    await finishOnboarding()
    return { pushed: result.pushed, pulled: result.pulled }
  }

  onProgress?.('Готовим локальную копию…')
  // Таблица — источник истины: локальные черновики заменяем её данными.
  await clearLocalData()
  await setLastRev(0)
  onProgress?.('Загружаем данные из таблицы…')
  const result = await runSync({ full: true })
  if (!result.ok) {
    throw new Error(result.error ?? 'Не удалось загрузить данные')
  }

  await finishOnboarding()
  return { pushed: result.pushed, pulled: result.pulled }
}

const finishOnboarding = async (): Promise<void> => {
  await Promise.all([
    setMeta('onboarding.completed', true),
    setMeta('onboarding.skipped', false),
    setMeta('onboarding.completedAt', nowIso()),
  ])
}

export const skipOnboarding = async (): Promise<void> => {
  await ensureSeedData()
  await Promise.all([
    setMeta('onboarding.completed', true),
    setMeta('onboarding.skipped', true),
    setMeta('onboarding.completedAt', nowIso()),
  ])
  useSyncStore.getState().setStatus('not-configured')
}

export const disconnectSync = async (): Promise<void> => {
  await clearSyncConfig()
  await setMeta('onboarding.skipped', true)
  useSyncStore.getState().setStatus('not-configured')
  useSyncStore.getState().setPending(0)
}

export const resetLocalData = async (): Promise<void> => {
  const configured = await isSyncConfigured()
  await clearLocalData()
  await setLastRev(0)

  if (configured && navigator.onLine) {
    const result = await runSync({ full: true })
    if (result.ok) return
  }

  await ensureSeedData(!configured)
}

export const hasCompletedOnboarding = isOnboardingCompleted
