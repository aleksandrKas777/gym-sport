import type { MuscleGroup, Trend } from '@/lib/db/schema'

export type {
  Exercise,
  ExerciseRecord,
  EntityMeta,
  EntityRecord,
  MuscleGroup,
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
