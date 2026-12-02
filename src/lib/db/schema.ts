import { z } from 'zod'

export const SCHEMA_VERSION = 3
export const APP_ID = 'gym-sport'

export const muscleGroupNameSchema = z.string().min(1)
export type MuscleGroup = z.infer<typeof muscleGroupNameSchema>

export const UNGROUPED_GROUP_ID = 'muscle-group-ungrouped'
export const UNGROUPED_GROUP_NAME = 'Без группы'

export const DEFAULT_MUSCLE_GROUPS = [
  { id: 'muscle-group-chest', name: 'Грудь', position: 0 },
  { id: 'muscle-group-back', name: 'Спина', position: 1 },
  { id: 'muscle-group-legs', name: 'Ноги', position: 2 },
  { id: 'muscle-group-shoulders', name: 'Плечи', position: 3 },
  { id: 'muscle-group-arms', name: 'Руки', position: 4 },
  { id: 'muscle-group-abs', name: 'Пресс', position: 5 },
] as const

const DEFAULT_GROUP_IDS: Record<string, string> = {
  Грудь: 'muscle-group-chest',
  Спина: 'muscle-group-back',
  Ноги: 'muscle-group-legs',
  Плечи: 'muscle-group-shoulders',
  Руки: 'muscle-group-arms',
  Пресс: 'muscle-group-abs',
}

/** Имя группы → стабильный ID. Используется при миграции на клиенте и в таблице. */
export const muscleGroupIdForName = (name: string): string => {
  const normalized = name.trim()
  if (normalized === UNGROUPED_GROUP_NAME) return UNGROUPED_GROUP_ID
  return (
    DEFAULT_GROUP_IDS[normalized] ??
    `muscle-group-${encodeURIComponent(normalized)}`
  )
}

/** Названия стартовых групп для демо-данных и обратной совместимости. */
export const MUSCLE_GROUPS: MuscleGroup[] = DEFAULT_MUSCLE_GROUPS.map(
  (group) => group.name,
)

export const exerciseLoadTypeSchema = z.enum([
  'bodyweight',
  'weighted',
  'duration',
])
export type ExerciseLoadType = z.infer<typeof exerciseLoadTypeSchema>

export const EXERCISE_LOAD_TYPE_LABELS: Record<
  ExerciseLoadType,
  string
> = {
  bodyweight: 'Свой вес',
  weighted: 'Дополнительный вес',
  duration: 'Длительность',
}

export const exerciseLoadTypeLabel = (
  type: ExerciseLoadType,
): string => EXERCISE_LOAD_TYPE_LABELS[type]

export const trendSchema = z.enum(['up', 'down', 'flat'])
export type Trend = z.infer<typeof trendSchema>

export const periodSchema = z.enum(['week', 'month', 'year'])
export type Period = z.infer<typeof periodSchema>

export const workoutStatusSchema = z.enum(['active', 'completed'])
export type WorkoutStatus = z.infer<typeof workoutStatusSchema>

export const syncEntitySchema = z.enum([
  'muscleGroups',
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

export const muscleGroupRecordSchema = z
  .object({
    id: z.string().min(1),
    name: z.string().min(1),
    position: z.number().int().min(0),
  })
  .extend(entityMetaSchema.shape)
export type MuscleGroupRecord = z.infer<typeof muscleGroupRecordSchema>

export const exerciseSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  muscle: muscleGroupNameSchema,
  muscleGroupId: z.string().min(1),
  loadType: exerciseLoadTypeSchema,
  comment: z.string().nullable().optional(),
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
    muscle: muscleGroupNameSchema,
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
    weight: z.number().min(-500),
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
  muscleGroupRecordSchema,
  exerciseRecordSchema,
  workoutRecordSchema,
  workoutExerciseRecordSchema,
  workoutSetRecordSchema,
])
export type EntityRecord = z.infer<typeof entityRecordSchema>
