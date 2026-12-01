import type {
  ChartPoint,
  Period,
  PeriodStat,
  WorkoutRecord,
  WorkoutSetRecord,
} from '@/types'
import { db } from './db'

type Totals = {
  count: number
  sets: number
  durationSec: number
}

type WorkoutBundle = {
  workout: WorkoutRecord
  exercises: Array<{
    id: string
    name: string
    sets: WorkoutSetRecord[]
  }>
}

export type StatsData = {
  tiles: PeriodStat[]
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

const startOfDay = (date: Date): Date =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate())

const startOfWeek = (date: Date): Date => {
  const start = startOfDay(date)
  const offset = (start.getDay() + 6) % 7
  start.setDate(start.getDate() - offset)
  return start
}

const addDays = (date: Date, days: number): Date => {
  const next = new Date(date)
  next.setDate(next.getDate() + days)
  return next
}

const addMonths = (date: Date, months: number): Date => {
  const next = new Date(date)
  next.setMonth(next.getMonth() + months)
  return next
}

const rangeFor = (
  period: Period,
  base = new Date(),
): { from: Date; to: Date; previousFrom: Date; previousTo: Date } => {
  if (period === 'week') {
    const from = startOfWeek(base)
    const to = addDays(from, 7)
    return {
      from,
      to,
      previousFrom: addDays(from, -7),
      previousTo: from,
    }
  }

  if (period === 'month') {
    const from = new Date(base.getFullYear(), base.getMonth(), 1)
    const to = addMonths(from, 1)
    const previousFrom = addMonths(from, -1)
    return { from, to, previousFrom, previousTo: from }
  }

  const from = new Date(base.getFullYear(), 0, 1)
  const to = new Date(base.getFullYear() + 1, 0, 1)
  const previousFrom = new Date(base.getFullYear() - 1, 0, 1)
  return { from, to, previousFrom, previousTo: from }
}

const loadWorkouts = async (
  from: Date,
  to: Date,
): Promise<WorkoutRecord[]> => {
  const records = await db.workouts
    .where('startedAt')
    .between(from.toISOString(), to.toISOString(), true, false)
    .toArray()
  return records.filter(
    (record) =>
      record.deletedAt === null && record.status === 'completed',
  )
}

const loadBundles = async (
  workouts: WorkoutRecord[],
): Promise<WorkoutBundle[]> => {
  if (workouts.length === 0) return []

  const exerciseRecords = await db.workoutExercises
    .where('workoutId')
    .anyOf(workouts.map((workout) => workout.id))
    .toArray()
  const activeExercises = exerciseRecords.filter(
    (record) => record.deletedAt === null,
  )

  const sets =
    activeExercises.length > 0
      ? await db.sets
          .where('workoutExerciseId')
          .anyOf(activeExercises.map((record) => record.id))
          .toArray()
      : []
  const activeSets = sets.filter((set) => set.deletedAt === null)

  return workouts.map((workout) => ({
    workout,
    exercises: activeExercises
      .filter((record) => record.workoutId === workout.id)
      .map((record) => ({
        id: record.id,
        name: record.name,
        sets: activeSets.filter(
          (set) => set.workoutExerciseId === record.id,
        ),
      })),
  }))
}

const computeTotals = (bundles: WorkoutBundle[]): Totals => ({
  count: bundles.length,
  sets: bundles.reduce(
    (sum, bundle) =>
      sum +
      bundle.exercises.reduce(
        (exerciseSum, exercise) =>
          exerciseSum +
          exercise.sets.filter((set) => set.done).length,
        0,
      ),
    0,
  ),
  durationSec: bundles.reduce(
    (sum, bundle) => sum + bundle.workout.durationSec,
    0,
  ),
})

const delta = (
  current: number,
  previous: number,
): { text: string; trend: 'up' | 'down' | 'flat' } => {
  if (previous <= 0) {
    return current > 0
      ? { text: 'новое', trend: 'up' }
      : { text: '—', trend: 'flat' }
  }
  const percent = Math.round(((current - previous) / previous) * 100)
  if (percent === 0) return { text: '0%', trend: 'flat' }
  return {
    text: `${percent > 0 ? '+' : ''}${percent}%`,
    trend: percent > 0 ? 'up' : 'down',
  }
}

const buildTiles = (
  current: Totals,
  previous: Totals,
): PeriodStat[] => {
  const countDelta = delta(current.count, previous.count)
  const setsDelta = delta(current.sets, previous.sets)
  const durationDelta = delta(current.durationSec, previous.durationSec)

  return [
    {
      id: 'count',
      label: 'Тренировок',
      value: String(current.count),
      delta: countDelta.text,
      trend: countDelta.trend,
    },
    {
      id: 'sets',
      label: 'Подходы',
      value: String(current.sets),
      delta: setsDelta.text,
      trend: setsDelta.trend,
    },
    {
      id: 'duration',
      label: 'Время',
      value:
        current.durationSec > 0
          ? `${Math.floor(current.durationSec / 3600)}:${String(
              Math.floor((current.durationSec % 3600) / 60),
            ).padStart(2, '0')}`
          : '—',
      unit: current.durationSec > 0 ? 'ч' : undefined,
      delta: durationDelta.text,
      trend: durationDelta.trend,
    },
  ]
}

const buildWeekBars = (workouts: WorkoutRecord[]): ChartPoint[] => {
  const values = WEEKDAYS.map((label) => ({ label, value: 0 }))
  for (const workout of workouts) {
    const index = (new Date(workout.startedAt).getDay() + 6) % 7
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
    const date = new Date(workout.startedAt)
    const week = Math.min(
      weeks - 1,
      Math.floor((date.getDate() - 1) / 7),
    )
    values[week].value += 1
  }
  return values
}

const buildYearBars = (workouts: WorkoutRecord[]): ChartPoint[] => {
  const values = MONTHS.map((label) => ({ label, value: 0 }))
  for (const workout of workouts) {
    const month = new Date(workout.startedAt).getMonth()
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
  const { from, to, previousFrom, previousTo } = rangeFor(period)
  const [workouts, previousWorkouts] = await Promise.all([
    loadWorkouts(from, to),
    loadWorkouts(previousFrom, previousTo),
  ])
  const [bundles, previousBundles] = await Promise.all([
    loadBundles(workouts),
    loadBundles(previousWorkouts),
  ])

  const currentTotals = computeTotals(bundles)
  const previousTotals = computeTotals(previousBundles)
  const bars = buildBars(period, workouts)

  return {
    tiles: buildTiles(currentTotals, previousTotals),
    bars: bars.bars,
    barTitle: bars.title,
    barsCaption: bars.caption,
    hasData: workouts.length > 0,
  }
}
