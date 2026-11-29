import { z } from 'zod'
import { muscleGroupSchema } from '@/lib/db/schema'

export const exerciseFormSchema = z.object({
  name: z.string().trim().min(2, 'Название слишком короткое'),
  muscle: muscleGroupSchema,
  equipment: z.string().trim().min(1, 'Укажи инвентарь'),
  defaultWeight: z.number().min(0),
  defaultReps: z.number().int().min(1).max(200),
})

export type ExerciseForm = z.infer<typeof exerciseFormSchema>
