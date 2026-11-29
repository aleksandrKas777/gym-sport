import { z } from 'zod'

export const SCHEMA_VERSION = 1
export const APP_ID = 'gym-sport'

export const muscleGroupSchema = z.enum([
  'Грудь',
  'Спина',
  'Ноги',
  'Плечи',
  'Руки',
  'Пресс',
])
export type MuscleGroup = z.infer<typeof muscleGroupSchema>

export const MUSCLE_GROUPS: MuscleGroup[] = [...muscleGroupSchema.options]

export const trendSchema = z.enum(['up', 'down', 'flat'])
export type Trend = z.infer<typeof trendSchema>

export const periodSchema = z.enum(['week', 'month', 'year'])
export type Period = z.infer<typeof periodSchema>

export const workoutStatusSchema = z.enum(['active', 'completed'])
export type WorkoutStatus = z.infer<typeof workoutStatusSchema>

export const syncEntitySchema = z.enum([
  'exercises',
  'workouts',
  'workoutExercises',
  'sets',
])
export type SyncEntity = z.infer<typeof syncEntitySchema>

export const entityMetaSchema = z.object({
  createdAt: z.string().min(1),
  updatedAt: z.string().min(1),
  deletedAt: z.string().nullable(),
  rev: z.number().int().min(0),
})
export type EntityMeta = z.infer<typeof entityMetaSchema>

export const exerciseSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  muscle: muscleGroupSchema,
  equipment: z.string(),
  defaultWeight: z.number().min(0),
  defaultReps: z.number().int().min(0),
  isRecord: z.boolean().nullable().optional(),
  delta: z.number().nullable().optional(),
  recent: z.boolean().nullable().optional(),
})
export type Exercise = z.infer<typeof exerciseSchema>

export const exerciseRecordSchema = exerciseSchema.extend(entityMetaSchema.shape)
export type ExerciseRecord = z.infer<typeof exerciseRecordSchema>

export const workoutRecordSchema = z
  .object({
    id: z.string().min(1),
    title: z.string().min(1),
    status: workoutStatusSchema,
    startedAt: z.string().min(1),
    finishedAt: z.string().nullable(),
    durationSec: z.number().int().min(0),
    volumeKg: z.number().min(0),
  })
  .extend(entityMetaSchema.shape)
export type WorkoutRecord = z.infer<typeof workoutRecordSchema>

export const workoutExerciseRecordSchema = z
  .object({
    id: z.string().min(1),
    workoutId: z.string().min(1),
    exerciseId: z.string().min(1),
    name: z.string().min(1),
    muscle: muscleGroupSchema,
    equipment: z.string(),
    position: z.number().int().min(0),
  })
  .extend(entityMetaSchema.shape)
export type WorkoutExerciseRecord = z.infer<
  typeof workoutExerciseRecordSchema
>

export const workoutSetRecordSchema = z
  .object({
    id: z.string().min(1),
    workoutExerciseId: z.string().min(1),
    position: z.number().int().min(0),
    weight: z.number().min(0),
    reps: z.number().int().min(0),
    done: z.boolean(),
    previous: z.string().nullable(),
  })
  .extend(entityMetaSchema.shape)
export type WorkoutSetRecord = z.infer<typeof workoutSetRecordSchema>

export const outboxItemSchema = z.object({
  key: z.string().min(1),
  entity: syncEntitySchema,
  entityId: z.string().min(1),
  createdAt: z.string().min(1),
  attempts: z.number().int().min(0),
})
export type OutboxItem = z.infer<typeof outboxItemSchema>

export const metaEntrySchema = z.object({
  key: z.string().min(1),
  value: z.unknown(),
})
export type MetaEntry = z.infer<typeof metaEntrySchema>

export const entityRecordSchema = z.union([
  exerciseRecordSchema,
  workoutRecordSchema,
  workoutExerciseRecordSchema,
  workoutSetRecordSchema,
])
export type EntityRecord = z.infer<typeof entityRecordSchema>
