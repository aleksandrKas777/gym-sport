import { Badge, Card, SectionHead } from '@/components'
import { formatClock, formatWeight } from '@/lib/format'
import type { LastWorkoutSummary, WorkoutExercise } from '@/types'

const topSetLabel = (exercise: WorkoutExercise): string | null => {
  const done = exercise.sets.filter((set) => set.done)
  if (done.length === 0) return null

  const best = [...done].sort((left, right) =>
    exercise.loadType === 'weighted'
      ? right.weight - left.weight || right.reps - left.reps
      : right.reps - left.reps || right.weight - left.weight,
  )[0]
  if (!best) return null

  if (exercise.loadType === 'duration') return formatClock(best.reps)
  return exercise.loadType === 'bodyweight'
    ? `${best.reps} повторений`
    : `${formatWeight(best.weight)} кг × ${best.reps}`
}

export type LastWorkoutCardProps = {
  workout: LastWorkoutSummary
}

export const LastWorkoutCard = ({ workout }: LastWorkoutCardProps) => {
  const summaries = workout.exercises.map((exercise) => ({
    exercise,
    topSet: topSetLabel(exercise),
  }))

  return (
    <Card className="gap-3">
      <SectionHead
        title="Последняя тренировка"
        subtitle={workout.relative}
        action={
          <Badge variant="outline">
            {workout.exercises.length} упражн.
          </Badge>
        }
      />

      {summaries.length > 0 ? (
        <div className="flex flex-col divide-y divide-border border-t border-border">
          {summaries.map(({ exercise, topSet }) => (
            <div
              key={exercise.id}
              className="flex items-center gap-2.5 py-2"
            >
              <span className="min-w-0 truncate text-[13.5px] font-medium">
                {exercise.name}
              </span>
              <span className="tabular ml-auto shrink-0 text-[13px] font-semibold text-subtle">
                {topSet ?? '—'}
              </span>
            </div>
          ))}
        </div>
      ) : (
        <p className="border-t border-border pt-2 text-center text-[12.5px] text-subtle">
          В этой тренировке не было упражнений.
        </p>
      )}
    </Card>
  )
}
