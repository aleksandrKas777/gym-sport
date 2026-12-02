import type {
  ExerciseLoadType,
  MuscleGroup,
  Trend,
} from '@/lib/db/schema'

export type {
  Exercise,
  ExerciseLoadType,
  ExerciseRecord,
  EntityMeta,
  EntityRecord,
  MuscleGroup,
  MuscleGroupRecord,
  OutboxItem,
  Period,
  SyncEntity,
  Trend,
  WorkoutExerciseRecord,
  WorkoutRecord,
  WorkoutSetRecord,
  WorkoutStatus,
} from '@/lib/db/schema'

export type ChartPoint = {
  label: string
  value: number
}

export type ExerciseHistoryEntry = {
  date: string
  value: string
  tone: 'accent' | 'neutral'
}

export type LastExercisePerformance = {
  workoutId: string
  startedAt: string
  relative: string
  sets: Array<{
    weight: number
    reps: number
    done: boolean
  }>
}

export type ExercisePerformanceTone =
  | 'fresh'
  | 'recent'
  | 'stale'
  | 'muted'

export type ExercisePerformanceHint = {
  relative: string
  topSet: string
  tone: ExercisePerformanceTone
}

export type ExercisePerformanceHistory = {
  metric: 'weight' | 'reps' | 'duration'
  points: ChartPoint[]
}

export type ExerciseHistoryRange = {
  from?: Temporal.PlainDate
  to?: Temporal.PlainDate
}

export type ExerciseBestResult = {
  metric: 'weight' | 'reps' | 'duration'
  weight: number
  reps: number
  date: string
  relative: string
}

export type LastWorkoutSummary = {
  id: string
  title: string
  startedAt: string
  relative: string
  durationSec: number
  doneSets: number
  exercises: WorkoutExercise[]
}

export type WorkoutHistoryItem = {
  id: string
  title: string
  startedAt: string
  relative: string
  durationSec: number
  exerciseCount: number
  muscleGroups: string[]
  doneSets: number
}

export type WorkoutDetails = {
  id: string
  title: string
  startedAt: string
  relative: string
  durationSec: number
  exercises: WorkoutExercise[]
  doneSets: number
  totalSets: number
}

export type WorkoutCalendarDay = {
  dateKey: string
  count: number
}

export type MuscleSlice = {
  label: string
  value: number
  color: string
}

export type PeriodStat = {
  id: string
  label: string
  value: string
  unit?: string
  delta?: string
  trend: Trend
}

/** Представление подхода для UI. */
export type WorkoutSet = {
  id: string
  weight: number
  reps: number
  done: boolean
  previous?: string
}

/** Представление упражнения в тренировке для UI. */
export type WorkoutExercise = {
  id: string
  exerciseId: string
  name: string
  muscle: MuscleGroup
  loadType: ExerciseLoadType
  comment?: string
  sets: WorkoutSet[]
}

/** Демо-модель для витрины дизайн-системы. */
export type WorkoutSession = {
  id: string
  title: string
  date: string
  duration: string
  exercises: WorkoutExercise[]
}
