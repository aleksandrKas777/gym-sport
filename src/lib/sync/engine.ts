import {
  clearOutbox,
  countPendingChanges,
  listOutbox,
  markEntitySynced,
  readEntityRecord,
} from '@/lib/db/repositories'
import { db } from '@/lib/db/db'
import { nowIso } from '@/lib/datetime'
import type {
  ExerciseRecord,
  MuscleGroupRecord,
  SyncEntity,
  WorkoutExerciseRecord,
  WorkoutRecord,
  WorkoutSetRecord,
} from '@/types'
import { useSyncStore } from '@/stores/useSyncStore'
import { pullChanges, pushChanges } from './api'
import type { Changes } from './schemas'
import {
  getLastRev,
  getLastSyncedAt,
  getSyncConfig,
  isSyncConfigured,
  setLastRev,
  setLastSyncedAt,
} from './config'

export type SyncResult = {
  ok: boolean
  pushed: number
  pulled: number
  error?: string
}

type OutboxSnapshot = {
  entity: SyncEntity
  id: string
  updatedAt: string
}

const emptyChanges = (): Changes => ({
  muscleGroups: [],
  exercises: [],
  workouts: [],
  workoutExercises: [],
  sets: [],
})

const isOnline = (): boolean =>
  typeof navigator === 'undefined' || navigator.onLine

const collectChanges = async (): Promise<{
  changes: Changes
  snapshots: OutboxSnapshot[]
}> => {
  const items = await listOutbox()
  const changes = emptyChanges()
  const snapshots: OutboxSnapshot[] = []

  for (const item of items) {
    const record = await readEntityRecord(item.entity, item.entityId)
    if (!record) {
      await clearOutbox(item.entity, item.entityId)
      continue
    }

    switch (item.entity) {
      case 'muscleGroups':
        changes.muscleGroups.push(record as MuscleGroupRecord)
        break
      case 'exercises':
        changes.exercises.push(record as ExerciseRecord)
        break
      case 'workouts':
        changes.workouts.push(record as WorkoutRecord)
        break
      case 'workoutExercises':
        changes.workoutExercises.push(record as WorkoutExerciseRecord)
        break
      case 'sets':
        changes.sets.push(record as WorkoutSetRecord)
        break
    }

    snapshots.push({
      entity: item.entity,
      id: item.entityId,
      updatedAt: record.updatedAt,
    })
  }

  return { changes, snapshots }
}

const hasChanges = (changes: Changes): boolean =>
  changes.muscleGroups.length +
    changes.exercises.length +
    changes.workouts.length +
    changes.workoutExercises.length +
    changes.sets.length >
  0

const applyChanges = async (changes: Changes): Promise<number> => {
  const pending = new Set(
    (await db.outbox.toArray()).map((item) => item.key),
  )
  const muscleGroups = changes.muscleGroups.filter(
    (record) => !pending.has(`muscleGroups:${record.id}`),
  )
  const exercises = changes.exercises.filter(
    (record) => !pending.has(`exercises:${record.id}`),
  )
  const workouts = changes.workouts.filter(
    (record) => !pending.has(`workouts:${record.id}`),
  )
  const workoutExercises = changes.workoutExercises.filter(
    (record) => !pending.has(`workoutExercises:${record.id}`),
  )
  const sets = changes.sets.filter(
    (record) => !pending.has(`sets:${record.id}`),
  )

  await db.transaction(
    'rw',
    db.muscleGroups,
    db.exercises,
    db.workouts,
    db.workoutExercises,
    db.sets,
    async () => {
      if (muscleGroups.length > 0) {
        await db.muscleGroups.bulkPut(muscleGroups)
      }
      if (exercises.length > 0) await db.exercises.bulkPut(exercises)
      if (workouts.length > 0) await db.workouts.bulkPut(workouts)
      if (workoutExercises.length > 0) {
        await db.workoutExercises.bulkPut(workoutExercises)
      }
      if (sets.length > 0) await db.sets.bulkPut(sets)
    },
  )

  return (
    muscleGroups.length +
    exercises.length +
    workouts.length +
    workoutExercises.length +
    sets.length
  )
}

const pushOutbox = async (
  endpoint: string,
  token: string,
): Promise<number> => {
  const { changes, snapshots } = await collectChanges()
  if (!hasChanges(changes)) return 0

  const result = await pushChanges(endpoint, token, changes)
  const snapshotsByKey = new Map(
    snapshots.map((snapshot) => [
      `${snapshot.entity}:${snapshot.id}`,
      snapshot,
    ]),
  )

  for (const applied of result.applied) {
    const snapshot = snapshotsByKey.get(`${applied.entity}:${applied.id}`)
    if (!snapshot) continue
    await markEntitySynced(
      applied.entity,
      applied.id,
      applied.rev,
      snapshot.updatedAt,
    )
  }

  await setLastRev(result.lastRev)
  return result.applied.length
}

const pullUpdates = async (
  endpoint: string,
  token: string,
  full: boolean,
): Promise<number> => {
  let sinceRev = full ? 0 : await getLastRev()
  let pulled = 0

  for (let page = 0; page < 50; page += 1) {
    const result = await pullChanges(endpoint, token, sinceRev)
    pulled += await applyChanges(result.changes)
    await setLastRev(result.lastRev)
    sinceRev = result.lastRev
    if (!result.hasMore) break
  }

  if (full) await setLastRev(sinceRev)
  return pulled
}

let activeRun: Promise<SyncResult> | null = null

const run = async (options: {
  full?: boolean
  pushOnly?: boolean
}): Promise<SyncResult> => {
  const store = useSyncStore.getState()
  const config = await getSyncConfig()

  if (!config) {
    store.setStatus('not-configured')
    store.setPending(await countPendingChanges())
    return { ok: false, pushed: 0, pulled: 0, error: 'Синхронизация не настроена' }
  }

  if (!isOnline()) {
    store.setStatus('offline')
    store.setPending(await countPendingChanges())
    return { ok: false, pushed: 0, pulled: 0, error: 'Нет соединения' }
  }

  store.setStatus('syncing')
  store.setError(null)

  try {
    const pushed = await pushOutbox(config.endpoint, config.token)
    const pulled = options.pushOnly
      ? 0
      : await pullUpdates(config.endpoint, config.token, Boolean(options.full))

    const syncedAt = nowIso()
    await setLastSyncedAt(syncedAt)
    store.markSynced(syncedAt)
    store.setPending(await countPendingChanges())
    return { ok: true, pushed, pulled }
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Неизвестная ошибка синхронизации'
    store.setStatus('error')
    store.setError(message)
    store.setPending(await countPendingChanges())
    return { ok: false, pushed: 0, pulled: 0, error: message }
  }
}

export const runSync = (options: {
  full?: boolean
  pushOnly?: boolean
} = {}): Promise<SyncResult> => {
  if (activeRun) return activeRun
  activeRun = run(options).finally(() => {
    activeRun = null
  })
  return activeRun
}

export const refreshSyncState = async (): Promise<void> => {
  const store = useSyncStore.getState()
  const configured = await isSyncConfigured()
  const lastSyncedAt = await getLastSyncedAt()
  store.setPending(await countPendingChanges())
  if (lastSyncedAt) store.setLastSyncedAt(lastSyncedAt)
  if (!configured) {
    store.setStatus('not-configured')
  } else if (store.status === 'not-configured') {
    store.setStatus(navigator.onLine ? 'idle' : 'offline')
  }
}
