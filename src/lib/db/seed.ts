import { EXERCISES } from '@/lib/mock'
import { nowIso } from '@/lib/datetime'
import { db, seedMuscleGroups } from './db'
import type { ExerciseRecord } from './schema'

const now = () => nowIso()

export const buildExerciseRecord = (
  exercise: (typeof EXERCISES)[number],
): ExerciseRecord => {
  const timestamp = now()
  return {
    ...exercise,
    createdAt: timestamp,
    updatedAt: timestamp,
    deletedAt: null,
    rev: 0,
  }
}

export const seedExercises = async (
  queueForSync = true,
): Promise<number> => {
  await seedMuscleGroups()

  const existing = await db.exercises.count()
  if (existing > 0) return 0

  const records = EXERCISES.map(buildExerciseRecord)
  await db.transaction('rw', db.exercises, db.outbox, async () => {
    await db.exercises.bulkPut(records)
    if (!queueForSync) return
    await db.outbox.bulkPut(
      records.map((record) => ({
        key: `exercises:${record.id}`,
        entity: 'exercises' as const,
        entityId: record.id,
        createdAt: record.createdAt,
        attempts: 0,
      })),
    )
  })

  return records.length
}

export const ensureSeedData = async (
  queueForSync = true,
): Promise<void> => {
  await seedExercises(queueForSync)
}
