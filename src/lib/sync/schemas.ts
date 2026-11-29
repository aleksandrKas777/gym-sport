import { z } from 'zod'
import {
  exerciseRecordSchema,
  muscleGroupRecordSchema,
  syncEntitySchema,
  workoutExerciseRecordSchema,
  workoutRecordSchema,
  workoutSetRecordSchema,
} from '@/lib/db/schema'

const errorEnvelopeSchema = z.object({
  ok: z.literal(false),
  error: z.string(),
})

const okEnvelope = <T extends z.ZodType>(data: T) =>
  z.object({
    ok: z.literal(true),
    data,
  })

export const tableCountsSchema = z.object({
  exercises: z.number().int().min(0),
  workouts: z.number().int().min(0),
  workoutExercises: z.number().int().min(0),
  sets: z.number().int().min(0),
})
export type TableCounts = z.infer<typeof tableCountsSchema>

export const bootstrapResponseSchema = z.union([
  okEnvelope(
    z.object({
      appId: z.string().nullable(),
      schemaVersion: z.number().int().nullable(),
      initialized: z.boolean(),
      empty: z.boolean(),
      lastRev: z.number().int().min(0),
      counts: tableCountsSchema,
    }),
  ),
  errorEnvelopeSchema,
])
export type BootstrapResponse = z.infer<typeof bootstrapResponseSchema>
export type BootstrapData = Extract<
  BootstrapResponse,
  { ok: true }
>['data']

export const changesSchema = z.object({
  muscleGroups: z.array(muscleGroupRecordSchema),
  exercises: z.array(exerciseRecordSchema),
  workouts: z.array(workoutRecordSchema),
  workoutExercises: z.array(workoutExerciseRecordSchema),
  sets: z.array(workoutSetRecordSchema),
})
export type Changes = z.infer<typeof changesSchema>

export const initResponseSchema = z.union([
  okEnvelope(
    z.object({
      lastRev: z.number().int().min(0),
      counts: tableCountsSchema,
    }),
  ),
  errorEnvelopeSchema,
])

export const pushResponseSchema = z.union([
  okEnvelope(
    z.object({
      applied: z.array(
        z.object({
          entity: syncEntitySchema,
          id: z.string().min(1),
          rev: z.number().int().min(0),
        }),
      ),
      lastRev: z.number().int().min(0),
    }),
  ),
  errorEnvelopeSchema,
])
export type PushData = Extract<
  z.infer<typeof pushResponseSchema>,
  { ok: true }
>['data']

export const pullResponseSchema = z.union([
  okEnvelope(
    z.object({
      changes: changesSchema,
      lastRev: z.number().int().min(0),
      hasMore: z.boolean(),
    }),
  ),
  errorEnvelopeSchema,
])
export type PullData = Extract<
  z.infer<typeof pullResponseSchema>,
  { ok: true }
>['data']
