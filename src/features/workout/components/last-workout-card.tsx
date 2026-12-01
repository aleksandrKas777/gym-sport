import { CheckCheck, Timer, Weight } from 'lucide-react'
import { Badge, Card, SectionHead } from '@/components'
import {
  formatNumber,
  formatTons,
  formatWeight,
} from '@/lib/format'
import type { LastWorkoutSummary, WorkoutExercise } from '@/types'
import { StatPill } from './stat-pill'

const MAX_EXERCISES = 4

const formatDuration = (totalSeconds: number): string => {
  const minutes = Math.max(0, Math.round(totalSeconds / 60))
  if (minutes < 60) return `${minutes} мин`
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  return rest > 0 ? `${hours} ч ${rest} мин` : `${hours} ч`
}

const formatVolume = (kg: number): string =>
  kg >= 1000 ? formatTons(kg) : `${formatNumber(kg)} кг`

const topSetLabel = (exercise: WorkoutExercise): string | null => {
  const done = exercise.sets.filter((set) => set.done)
  if (done.length === 0) return null

  const best = [...done].sort((left, right) =>
    exercise.loadType === 'bodyweight'
      ? right.reps - left.reps || right.weight - left.weight
      : right.weight - left.weight || right.reps - left.reps,
  )[0]
  if (!best) return null

  return exercise.loadType === 'bodyweight'
    ? `${best.reps} повторений`
    : `${formatWeight(best.weight)} кг × ${best.reps}`
}

export type LastWorkoutCardProps = {
  workout: LastWorkoutSummary
}

export const LastWorkoutCard = ({ workout }: LastWorkoutCardProps) => {
  const summaries = workout.exercises.flatMap((exercise) => {
    const topSet = topSetLabel(exercise)
    return topSet ? [{ exercise, topSet }] : []
  })
  const shown = summaries.slice(0, MAX_EXERCISES)
  const hidden = summaries.length - shown.length

  return (
    <Card className="gap-3">
      <SectionHead
        title="Последняя тренировка"
        subtitle={workout.relative}
        action={
          <Badge variant="outline">{summaries.length} упражн.</Badge>
        }
      />

      <div className="grid grid-cols-3 gap-1.75">
        <StatPill
          icon={<Timer size={14} />}
          value={formatDuration(workout.durationSec)}
          label="время"
        />
        <StatPill
          icon={<Weight size={14} />}
          value={formatVolume(workout.volumeKg)}
          label="тоннаж"
        />
        <StatPill
          icon={<CheckCheck size={14} />}
          value={String(workout.doneSets)}
          label="подходы"
        />
      </div>

      {shown.length > 0 ? (
        <div className="flex flex-col divide-y divide-border border-t border-border">
          {shown.map(({ exercise, topSet }) => (
            <div
              key={exercise.id}
              className="flex items-center gap-2.5 py-2"
            >
              <span className="min-w-0 truncate text-[12px] font-medium">
                {exercise.name}
              </span>
              <span className="tabular ml-auto shrink-0 text-[11.5px] font-semibold text-subtle">
                {topSet}
              </span>
            </div>
          ))}
          {hidden > 0 ? (
            <p className="pt-2 text-center text-[10.5px] text-subtle">
              и ещё {hidden} упражн.
            </p>
          ) : null}
        </div>
      ) : (
        <p className="border-t border-border pt-2 text-center text-[11px] text-subtle">
          В этой тренировке не отмечено ни одного подхода.
        </p>
      )}
    </Card>
  )
}
