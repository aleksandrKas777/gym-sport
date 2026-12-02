import type { ChartPoint, Period, WorkoutRecord } from '@/types'
import {
  addDays,
  currentPlainDate,
  plainDateFromInstant,
  startOfDayIso,
  startOfWeek,
} from '@/lib/datetime'
import { db } from './db'

export type StatsData = {
  bars: ChartPoint[]
  barTitle: string
  barsCaption: string
  hasData: boolean
}

const WEEKDAYS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс']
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

const rangeFor = (
  period: Period,
  base = currentPlainDate(),
): { from: Temporal.PlainDate; to: Temporal.PlainDate } => {
  if (period === 'week') {
    const from = startOfWeek(base)
    return { from, to: addDays(from, 7) }
  }

  if (period === 'month') {
    const from = base.with({ day: 1 })
    return { from, to: from.add({ months: 1 }) }
  }

  const from = base.with({ month: 1, day: 1 })
  return { from, to: from.add({ years: 1 }) }
}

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

const buildWeekBars = (workouts: WorkoutRecord[]): ChartPoint[] => {
  const values = WEEKDAYS.map((label) => ({ label, value: 0 }))
  for (const workout of workouts) {
    const index = plainDateFromInstant(workout.startedAt).dayOfWeek - 1
    values[index].value += 1
  }
  return values
}

const buildMonthBars = (workouts: WorkoutRecord[]): ChartPoint[] => {
  const weeks = 5
  const values = Array.from({ length: weeks }, (_, index) => ({
    label: `${index + 1} нед`,
    value: 0,
  }))
  for (const workout of workouts) {
    const date = plainDateFromInstant(workout.startedAt)
    const week = Math.min(
      weeks - 1,
      Math.floor((date.day - 1) / 7),
    )
    values[week].value += 1
  }
  return values
}

const buildYearBars = (workouts: WorkoutRecord[]): ChartPoint[] => {
  const values = MONTHS.map((label) => ({ label, value: 0 }))
  for (const workout of workouts) {
    const month = plainDateFromInstant(workout.startedAt).month - 1
    values[month].value += 1
  }
  return values
}

const buildBars = (
  period: Period,
  workouts: WorkoutRecord[],
): { bars: ChartPoint[]; title: string; caption: string } => {
  if (period === 'week') {
    return {
      bars: buildWeekBars(workouts),
      title: 'Тренировки по дням',
      caption: 'Количество за каждый день',
    }
  }
  if (period === 'month') {
    return {
      bars: buildMonthBars(workouts),
      title: 'Тренировки по неделям',
      caption: 'Количество за каждую неделю месяца',
    }
  }
  return {
    bars: buildYearBars(workouts),
    title: 'Тренировки по месяцам',
    caption: 'Количество за каждый месяц года',
  }
}

export const getStatsData = async (
  period: Period,
): Promise<StatsData> => {
  const { from, to } = rangeFor(period)
  const workouts = await loadWorkouts(from, to)
  const bars = buildBars(period, workouts)

  return {
    bars: bars.bars,
    barTitle: bars.title,
    barsCaption: bars.caption,
    hasData: workouts.length > 0,
  }
}
