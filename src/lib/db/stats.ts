import { formatShortDate, formatWeight } from '@/lib/format'
import type {
  ChartPoint,
  MuscleGroup,
  MuscleSlice,
  Period,
  PeriodStat,
  WorkoutRecord,
  WorkoutSetRecord,
} from '@/types'
import { db } from './db'

type Totals = {
  count: number
  volumeKg: number
  durationSec: number
}

type WorkoutBundle = {
  workout: WorkoutRecord
  exercises: Array<{
    id: string
    name: string
    muscle: MuscleGroup
    sets: WorkoutSetRecord[]
  }>
}

export type StatsData = {
  tiles: PeriodStat[]
  bars: ChartPoint[]
  barTitle: string
  barsCaption: string
  dense: boolean
  bench: ChartPoint[]
  benchDelta: number
  benchBest: string
  bench1RM: string
  muscleSplit: MuscleSlice[]
  muscleCenter: string
  heatmap: number[][]
  hasData: boolean
}

const MUSCLE_COLORS: Record<string, string> = {
  Грудь: '#d7ff3e',
  Спина: '#60a5fa',
  Ноги: '#a78bfa',
  Плечи: '#fbbf24',
  Руки: '#ff5a5f',
  Пресс: '#34d399',
  'Без группы': '#9aa1ac',
}

const EXTRA_GROUP_COLORS = [
  '#f472b6',
  '#22d3ee',
  '#fb923c',
  '#c084fc',
  '#4ade80',
  '#facc15',
  '#38bdf8',
]

const colorForMuscle = (label: string): string => {
  const preset = MUSCLE_COLORS[label]
  if (preset) return preset
  let hash = 0
  for (const char of label) hash = (hash * 31 + char.charCodeAt(0)) >>> 0
  return EXTRA_GROUP_COLORS[hash % EXTRA_GROUP_COLORS.length]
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

const dateKey = (date: Date): string => {
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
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
        muscle: record.muscle,
        sets: activeSets.filter(
          (set) => set.workoutExerciseId === record.id,
        ),
      })),
  }))
}

const computeTotals = (workouts: WorkoutRecord[]): Totals => ({
  count: workouts.length,
  volumeKg: workouts.reduce(
    (sum, workout) => sum + workout.volumeKg,
    0,
  ),
  durationSec: workouts.reduce(
    (sum, workout) => sum + workout.durationSec,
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
  const volumeDelta = delta(current.volumeKg, previous.volumeKg)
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
      id: 'volume',
      label: 'Тоннаж',
      value: formatWeight(current.volumeKg / 1000),
      unit: 'т',
      delta: volumeDelta.text,
      trend: volumeDelta.trend,
    },
    {
      id: 'duration',
      label: 'Время',
      value: `${Math.floor(current.durationSec / 3600)}:${String(
        Math.floor((current.durationSec % 3600) / 60),
      ).padStart(2, '0')}`,
      unit: 'ч',
      delta: durationDelta.text,
      trend: durationDelta.trend,
    },
  ]
}

const buildWeekBars = (workouts: WorkoutRecord[], from: Date): ChartPoint[] => {
  const values = WEEKDAYS.map((label) => ({ label, value: 0 }))
  for (const workout of workouts) {
    const index = (new Date(workout.startedAt).getDay() + 6) % 7
    values[index].value += workout.volumeKg / 1000
  }
  void from
  return values.map((point) => ({
    ...point,
    value: Math.round(point.value * 10) / 10,
  }))
}

const buildMonthBars = (
  workouts: WorkoutRecord[],
  from: Date,
): ChartPoint[] => {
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
    values[week].value += workout.volumeKg / 1000
  }
  void from
  return values.map((point) => ({
    ...point,
    value: Math.round(point.value * 10) / 10,
  }))
}

const buildYearBars = (workouts: WorkoutRecord[]): ChartPoint[] => {
  const values = MONTHS.map((label) => ({ label, value: 0 }))
  for (const workout of workouts) {
    const month = new Date(workout.startedAt).getMonth()
    values[month].value += workout.volumeKg / 1000
  }
  return values.map((point) => ({
    ...point,
    value: Math.round(point.value),
  }))
}

const buildBars = (
  period: Period,
  workouts: WorkoutRecord[],
  from: Date,
): { bars: ChartPoint[]; title: string; caption: string } => {
  if (period === 'week') {
    return {
      bars: buildWeekBars(workouts, from),
      title: 'Тоннаж по дням',
      caption: 'Сумма за каждый день с тренировкой',
    }
  }
  if (period === 'month') {
    return {
      bars: buildMonthBars(workouts, from),
      title: 'Тоннаж по неделям',
      caption: 'Сумма за каждую неделю месяца',
    }
  }
  return {
    bars: buildYearBars(workouts),
    title: 'Тоннаж по месяцам',
    caption: 'Сумма за каждый месяц года',
  }
}

const isBench = (name: string): boolean =>
  name.toLocaleLowerCase('ru-RU').includes('жим лёжа')

const buildBench = (
  bundles: WorkoutBundle[],
): {
  points: ChartPoint[]
  delta: number
  best: string
  oneRepMax: string
} => {
  const points: ChartPoint[] = []
  let bestWeight = 0
  let bestReps = 0

  for (const bundle of bundles) {
    const bench = bundle.exercises.find((exercise) =>
      isBench(exercise.name),
    )
    if (!bench) continue

    const done = bench.sets.filter((set) => set.done)
    const best = done.sort((left, right) => right.weight - left.weight)[0]
    if (!best || best.weight <= 0) continue

    points.push({
      label: formatShortDate(bundle.workout.startedAt),
      value: best.weight,
    })
    if (best.weight > bestWeight) {
      bestWeight = best.weight
      bestReps = best.reps
    }
  }

  return {
    points: points.slice(-8),
    delta:
      points.length > 1
        ? points[points.length - 1].value - points[0].value
        : 0,
    best:
      bestWeight > 0 ? `${formatWeight(bestWeight)} кг × ${bestReps}` : '—',
    oneRepMax:
      bestWeight > 0
        ? `${formatWeight(bestWeight * (1 + bestReps / 30))} кг`
        : '—',
  }
}

const buildMuscleSplit = (bundles: WorkoutBundle[]): MuscleSlice[] => {
  const volumes = new Map<string, number>()
  for (const bundle of bundles) {
    for (const exercise of bundle.exercises) {
      const volume = exercise.sets
        .filter((set) => set.done)
        .reduce((sum, set) => sum + set.weight * set.reps, 0)
      if (volume <= 0) continue
      volumes.set(
        exercise.muscle,
        (volumes.get(exercise.muscle) ?? 0) + volume,
      )
    }
  }

  const total = [...volumes.values()].reduce((sum, value) => sum + value, 0)
  if (total <= 0) return []

  return [...volumes.entries()]
    .sort((left, right) => right[1] - left[1])
    .slice(0, 5)
    .map(([label, volume]) => ({
      label,
      value: Math.round((volume / total) * 100),
      color: colorForMuscle(label),
    }))
}

const buildHeatmap = async (base = new Date()): Promise<number[][]> => {
  const currentWeek = startOfWeek(base)
  const firstWeek = addDays(currentWeek, -11 * 7)
  const workouts = await db.workouts
    .where('startedAt')
    .between(
      firstWeek.toISOString(),
      addDays(currentWeek, 7).toISOString(),
      true,
      false,
    )
    .toArray()

  const counts = new Map<string, number>()
  for (const workout of workouts) {
    if (workout.deletedAt !== null || workout.status !== 'completed') {
      continue
    }
    const key = dateKey(new Date(workout.startedAt))
    counts.set(key, (counts.get(key) ?? 0) + 1)
  }

  return Array.from({ length: 12 }, (_, weekIndex) =>
    Array.from({ length: 7 }, (_, dayIndex) => {
      const date = addDays(firstWeek, weekIndex * 7 + dayIndex)
      return Math.min(3, counts.get(dateKey(date)) ?? 0)
    }),
  )
}

export const getStatsData = async (
  period: Period,
): Promise<StatsData> => {
  const { from, to, previousFrom, previousTo } = rangeFor(period)
  const [workouts, previousWorkouts] = await Promise.all([
    loadWorkouts(from, to),
    loadWorkouts(previousFrom, previousTo),
  ])
  const [bundles, heatmap] = await Promise.all([
    loadBundles(workouts),
    buildHeatmap(),
  ])

  const currentTotals = computeTotals(workouts)
  const previousTotals = computeTotals(previousWorkouts)
  const bars = buildBars(period, workouts, from)
  const bench = buildBench(bundles)
  const muscleSplit = buildMuscleSplit(bundles)

  return {
    tiles: buildTiles(currentTotals, previousTotals),
    bars: bars.bars,
    barTitle: bars.title,
    barsCaption: bars.caption,
    dense: bars.bars.length > 8,
    bench: bench.points,
    benchDelta: bench.delta,
    benchBest: bench.best,
    bench1RM: bench.oneRepMax,
    muscleSplit,
    muscleCenter: muscleSplit[0] ? `${muscleSplit[0].value}%` : '—',
    heatmap,
    hasData: workouts.length > 0,
  }
}
