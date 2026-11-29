import Dexie, { type Table } from 'dexie'
import type {
  ExerciseRecord,
  MetaEntry,
  OutboxItem,
  WorkoutExerciseRecord,
  WorkoutRecord,
  WorkoutSetRecord,
} from './schema'

class GymDatabase extends Dexie {
  exercises!: Table<ExerciseRecord, string>
  workouts!: Table<WorkoutRecord, string>
  workoutExercises!: Table<WorkoutExerciseRecord, string>
  sets!: Table<WorkoutSetRecord, string>
  outbox!: Table<OutboxItem, string>
  meta!: Table<MetaEntry, string>

  constructor() {
    super('gym-sport')
    this.version(1).stores({
      exercises: 'id, name, muscle, updatedAt',
      workouts: 'id, status, startedAt, updatedAt',
      workoutExercises: 'id, workoutId, exerciseId, position, updatedAt',
      sets: 'id, workoutExerciseId, position, updatedAt',
      outbox: 'key, entity, entityId, createdAt',
      meta: 'key',
    })
  }
}

export const db = new GymDatabase()

export const requestPersistentStorage = async (): Promise<void> => {
  if (typeof navigator === 'undefined' || !navigator.storage?.persist) return
  try {
    await navigator.storage.persist()
  } catch {
    // Браузер может отклонить запрос — приложение продолжит работать.
  }
}
