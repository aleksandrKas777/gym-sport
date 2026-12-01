import { z } from 'zod'
import {
  DEFAULT_MUSCLE_GROUPS,
  UNGROUPED_GROUP_NAME,
  exerciseLoadTypeSchema,
  muscleGroupNameSchema,
} from '@/lib/db/schema'

const REPS = 8

export const legacyImportSetSchema = z.object({
  exercise: z.string().min(1),
  muscle: muscleGroupNameSchema,
  loadType: exerciseLoadTypeSchema,
  weight: z.number().min(0),
  reps: z.number().int().min(1),
})
export type LegacyImportSet = z.infer<typeof legacyImportSetSchema>

export const legacyWorkoutSchema = z.object({
  dateKey: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  startedAt: z.string().min(1),
  sets: z.array(legacyImportSetSchema).min(1),
})
export type LegacyWorkout = z.infer<typeof legacyWorkoutSchema>

export const legacyImportPlanSchema = z.object({
  workouts: z.array(legacyWorkoutSchema),
  skippedExercises: z.array(z.string()),
  warnings: z.array(z.string()),
})
export type LegacyImportPlan = z.infer<typeof legacyImportPlanSchema>

type ParsedDate = {
  key: string
  iso: string
}

/** Небольшой CSV-парсер: поддерживает кавычки, запятые и переносы внутри ячеек. */
const parseCsv = (input: string): string[][] => {
  const rows: string[][] = []
  let row: string[] = []
  let field = ''
  let quoted = false

  for (let index = 0; index < input.length; index += 1) {
    const char = input[index]

    if (quoted) {
      if (char === '"') {
        if (input[index + 1] === '"') {
          field += '"'
          index += 1
        } else {
          quoted = false
        }
      } else {
        field += char
      }
      continue
    }

    if (char === '"') {
      quoted = true
      continue
    }

    if (char === ',') {
      row.push(field)
      field = ''
      continue
    }

    if (char === '\n' || char === '\r') {
      if (char === '\r' && input[index + 1] === '\n') index += 1
      row.push(field)
      rows.push(row)
      row = []
      field = ''
      continue
    }

    field += char
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field)
    rows.push(row)
  }

  return rows
}

const parseHeaderDate = (value: string): ParsedDate | null => {
  const match = value.match(/(\d{1,2})\.(\d{1,2})\.(\d{4})/)
  if (!match) return null

  const year = Number(match[3]) === 2025 ? 2026 : Number(match[3])
  const monthIndex = Number(match[2]) - 1
  if (monthIndex < 0 || monthIndex > 11) return null

  const maxDay = new Date(year, monthIndex + 1, 0).getDate()
  const day = Math.min(Number(match[1]), maxDay)
  if (day < 1) return null

  const date = new Date(year, monthIndex, day, 12, 0, 0, 0)
  const key = `${year}-${String(monthIndex + 1).padStart(2, '0')}-${String(
    day,
  ).padStart(2, '0')}`

  return { key, iso: date.toISOString() }
}

const parseCellWeight = (raw: string): number | null => {
  const compact = raw.replace(/\s+/g, '')
  const match = compact.match(/^(-?\d+(?:[.,]\d+)?)кг(?:-(\d+))?$/i)
  if (!match) return null

  const base = Number(match[1].replace(',', '.'))
  if (!Number.isFinite(base) || base <= 0) return null

  const multiplier = match[2] ? Number(match[2]) : 1
  if (!Number.isFinite(multiplier) || multiplier < 1) return null

  return base * multiplier
}

const normalizeName = (name: string): string =>
  name.toLocaleLowerCase('ru-RU').replace(/ё/g, 'е').trim()

const DEFAULT_GROUP_NAMES: Set<string> = new Set(
  DEFAULT_MUSCLE_GROUPS.map((group) => group.name),
)

const resolveMuscle = (name: string): string => {
  const normalized = normalizeName(name)

  if (/бицепс|трицепс|молотки/.test(normalized)) return 'Руки'
  if (/плечи|обратная бабочка|толчок/.test(normalized)) return 'Плечи'
  if (
    /ноги|икры|ягодичн|гека|платформ|схождение ног|разведение ног|подъем ног/.test(
      normalized,
    )
  ) {
    return 'Ноги'
  }
  if (/пресс/.test(normalized)) return 'Пресс'
  if (/спина|тяга|подтягиван/.test(normalized)) return 'Спина'
  if (/грудь|бабочка|кроссовер|жим/.test(normalized)) return 'Грудь'

  return UNGROUPED_GROUP_NAME
}

const isPullUp = (name: string): boolean =>
  normalizeName(name).includes('подтягиван')

const isKnownGroup = (name: string): boolean => DEFAULT_GROUP_NAMES.has(name)

export const parseLegacySheetCsv = (input: string): LegacyImportPlan => {
  const rows = parseCsv(input)
  if (rows.length < 2) {
    throw new Error('CSV пустой или в нём нет строк с упражнениями')
  }

  const header = rows[0]
  const dates: Array<ParsedDate | null> = header.map((cell) =>
    parseHeaderDate(cell.trim()),
  )

  const headerDatesCount = dates.filter(Boolean).length
  if (headerDatesCount === 0) {
    throw new Error(
      'В первой строке не найдены даты формата ДД.ММ.ГГГГ. Скачай лист как CSV.',
    )
  }

  const warnings: string[] = []
  const skippedExercises: string[] = []
  const byDate = new Map<string, LegacyWorkout>()

  for (let rowIndex = 1; rowIndex < rows.length; rowIndex += 1) {
    const row = rows[rowIndex]
    const name = (row[0] ?? '').trim()
    if (!name) continue

    if (isPullUp(name)) {
      skippedExercises.push(name)
      continue
    }

    const muscle = resolveMuscle(name)
    if (!isKnownGroup(muscle)) {
      warnings.push(
        `Не удалось определить группу мышц для «${name}» — попало в «${UNGROUPED_GROUP_NAME}»`,
      )
    }

    for (let column = 1; column < header.length; column += 1) {
      const rawCell = (row[column] ?? '').trim()
      if (!rawCell) continue

      const date = dates[column]
      if (!date) {
        warnings.push(
          `Пропущена ячейка «${rawCell}» у «${name}»: в столбце нет даты`,
        )
        continue
      }

      const parsed = parseCellWeight(rawCell)
      if (parsed === null) {
        warnings.push(
          `Не распознан вес «${rawCell}» у «${name}» (${date.key})`,
        )
        continue
      }

      const existing = byDate.get(date.key) ?? {
        dateKey: date.key,
        startedAt: date.iso,
        sets: [],
      }

      existing.sets.push({
        exercise: name,
        muscle,
        loadType: 'weighted',
        weight: Math.round(parsed * 10) / 10,
        reps: REPS,
      })
      byDate.set(date.key, existing)
    }
  }

  const workouts = [...byDate.values()].sort((left, right) =>
    left.startedAt.localeCompare(right.startedAt),
  )

  if (workouts.length === 0) {
    throw new Error('В таблице не найдено ни одной тренировки')
  }

  return legacyImportPlanSchema.parse({
    workouts,
    skippedExercises,
    warnings,
  })
}
