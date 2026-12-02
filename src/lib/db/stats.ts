import type { ChartPoint, WorkoutRecord } from '@/types'
import {
  plainDateFromInstant,
  startOfDayIso,
} from '@/lib/datetime'
import { db } from './db'

export type StatsData = {
  bars: ChartPoint[]
  barTitle: string
  barsCaption: string
  hasData: boolean
}

const MONTHS = [
  'Янв',
  'Фев',
  'Мар',
  'Апр',
  'Май',
  'Июн',
  'Июл',
  'Авг',
  'Сен',
  'Окт',
  'Ноя',
  'Дек',
]

const loadWorkouts = async (
  from: Temporal.PlainDate,
  to: Temporal.PlainDate,
): Promise<WorkoutRecord[]> => {
  const records = await db.workouts
    .where('startedAt')
    .between(startOfDayIso(from), startOfDayIso(to), true, false)
    .toArray()
  return records.filter(
    (record) =>
      record.deletedAt === null && record.status === 'completed',
  )
}

const buildYearBars = (workouts: WorkoutRecord[]): ChartPoint[] => {
  const values = MONTHS.map((label) => ({ label, value: 0 }))
  for (const workout of workouts) {
    const month = plainDateFromInstant(workout.startedAt).month - 1
    values[month].value += 1
  }
  return values
}

/** Годы, в которых есть завершённые тренировки, новые сверху. */
export const listWorkoutYears = async (): Promise<number[]> => {
  const workouts = await db.workouts
    .filter(
      (record) =>
        record.status === 'completed' && record.deletedAt === null,
    )
    .toArray()
  const years = new Set(
    workouts.map(
      (workout) => plainDateFromInstant(workout.startedAt).year,
    ),
  )

  return [...years].sort((left, right) => right - left)
}

export const getStatsData = async (year: number): Promise<StatsData> => {
  const from = Temporal.PlainDate.from({ year, month: 1, day: 1 })
  const to = from.add({ years: 1 })
  const workouts = await loadWorkouts(from, to)

  return {
    bars: buildYearBars(workouts),
    barTitle: 'Тренировки по месяцам',
    barsCaption: 'Количество тренировок за каждый месяц года',
    hasData: workouts.length > 0,
  }
}
