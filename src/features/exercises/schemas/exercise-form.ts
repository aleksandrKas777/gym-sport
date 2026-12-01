import { z } from 'zod'
import { exerciseLoadTypeSchema } from '@/lib/db/schema'

export const exerciseFormSchema = z.object({
  name: z.string().trim().min(2, 'Название слишком короткое'),
  muscleGroupId: z.string().min(1, 'Выбери группу мышц'),
  loadType: exerciseLoadTypeSchema,
  comment: z
    .string()
    .trim()
    .max(200, 'Комментарий слишком длинный')
    .optional(),
})

export type ExerciseForm = z.infer<typeof exerciseFormSchema>
