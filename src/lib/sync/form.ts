import { z } from 'zod'

export const connectionFormSchema = z.object({
  endpoint: z
    .string()
    .trim()
    .url('Укажи корректный URL веб-приложения')
    .refine(
      (value) => value.startsWith('https://'),
      'URL должен начинаться с https://',
    ),
  token: z.string().trim().min(8, 'Токен слишком короткий'),
})

export type ConnectionForm = z.infer<typeof connectionFormSchema>
