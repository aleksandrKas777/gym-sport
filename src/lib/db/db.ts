import Dexie, { type Table } from 'dexie'
import type {
  ExerciseRecord,
  MetaEntry,
  MuscleGroupRecord,
  OutboxItem,
  WorkoutExerciseRecord,
  WorkoutRecord,
  WorkoutSetRecord,
} from './schema'
import {
  DEFAULT_MUSCLE_GROUPS,
  UNGROUPED_GROUP_ID,
  UNGROUPED_GROUP_NAME,
  muscleGroupIdForName,
} from './schema'

const now = () => new Date().toISOString()

class GymDatabase extends Dexie {
  muscleGroups!: Table<MuscleGroupRecord, string>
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

    this.version(2)
      .stores({
        muscleGroups: 'id, name, position, updatedAt',
        exercises: 'id, name, muscle, muscleGroupId, updatedAt',
        workouts: 'id, status, startedAt, updatedAt',
        workoutExercises: 'id, workoutId, exerciseId, position, updatedAt',
        sets: 'id, workoutExerciseId, position, updatedAt',
        outbox: 'key, entity, entityId, createdAt',
        meta: 'key',
      })
      .upgrade(async (transaction) => {
        const exercisesTable =
          transaction.table<ExerciseRecord, string>('exercises')
        const groupsTable =
          transaction.table<MuscleGroupRecord, string>('muscleGroups')
        const outboxTable =
          transaction.table<OutboxItem, string>('outbox')

        const exercises = await exercisesTable.toArray()
        const names = new Set<string>([
          ...DEFAULT_MUSCLE_GROUPS.map((group) => group.name),
          UNGROUPED_GROUP_NAME,
          ...exercises.map((exercise) =>
            exercise.muscle.trim() || UNGROUPED_GROUP_NAME,
          ),
        ])

        const timestamp = now()
        const groups: MuscleGroupRecord[] = [...names].map(
          (name, index) => {
            const preset = DEFAULT_MUSCLE_GROUPS.find(
              (group) => group.name === name,
            )
            return {
              id: muscleGroupIdForName(name),
              name,
              position:
                name === UNGROUPED_GROUP_NAME
                  ? 999
                  : (preset?.position ?? 100 + index),
              createdAt: timestamp,
              updatedAt: timestamp,
              deletedAt: null,
              rev: 0,
            }
          },
        )

        const updatedExercises = exercises.map((exercise) => ({
          ...exercise,
          muscleGroupId:
            exercise.muscleGroupId ||
            muscleGroupIdForName(exercise.muscle),
        }))

        await groupsTable.bulkPut(groups)
        await exercisesTable.bulkPut(updatedExercises)

        await outboxTable.bulkPut([
          ...groups.map((group) => ({
            key: `muscleGroups:${group.id}`,
            entity: 'muscleGroups' as const,
            entityId: group.id,
            createdAt: timestamp,
            attempts: 0,
          })),
          ...updatedExercises.map((exercise) => ({
            key: `exercises:${exercise.id}`,
            entity: 'exercises' as const,
            entityId: exercise.id,
            createdAt: timestamp,
            attempts: 0,
          })),
        ])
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

export const seedMuscleGroups = async (): Promise<MuscleGroupRecord[]> => {
  const existing = await db.muscleGroups.count()
  if (existing > 0) return db.muscleGroups.toArray()

  const timestamp = now()
  const records: MuscleGroupRecord[] = [
    ...DEFAULT_MUSCLE_GROUPS.map((group) => ({
      ...group,
      createdAt: timestamp,
      updatedAt: timestamp,
      deletedAt: null,
      rev: 0,
    })),
    {
      id: UNGROUPED_GROUP_ID,
      name: UNGROUPED_GROUP_NAME,
      position: 999,
      createdAt: timestamp,
      updatedAt: timestamp,
      deletedAt: null,
      rev: 0,
    },
  ]

  await db.transaction('rw', db.muscleGroups, db.outbox, async () => {
    await db.muscleGroups.bulkPut(records)
    await db.outbox.bulkPut(
      records.map((record) => ({
        key: `muscleGroups:${record.id}`,
        entity: 'muscleGroups' as const,
        entityId: record.id,
        createdAt: record.createdAt,
        attempts: 0,
      })),
    )
  })

  return records
}
