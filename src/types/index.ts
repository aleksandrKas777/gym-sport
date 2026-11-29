import type { MuscleGroup, Trend } from '@/lib/db/schema'

export type {
  Exercise,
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

export type ExercisePerformanceHint = {
  relative: string
  topSet: string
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
  muscleGroupId?: string
  equipment: string
  sets: WorkoutSet[]
}

/** Демо-модель для витрины дизайн-системы. */
export type WorkoutSession = {
  id: string
  title: string
  date: string
  duration: string
  volume: number
  exercises: WorkoutExercise[]
}
