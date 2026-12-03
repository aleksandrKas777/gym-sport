import { useState } from 'react'
import { Check, ChevronDown, Trash2 } from 'lucide-react'
import { Badge, Card, IconButton } from '@/components'
import {
  formatClock,
  formatShortDate,
  formatWeight,
  formatWorkoutDuration,
} from '@/lib/format'
import type { WorkoutDetails } from '@/types'
import { cn } from '@/lib/utils'

const DetailStat = ({
  label,
  value,
}: {
  label: string
  value: string
}) => {
  return (
    <div className="flex min-w-0 flex-col gap-0.5 rounded-[12px] border border-border bg-secondary/50 px-2.5 py-2">
      <span className="tabular truncate text-[14.5px] leading-tight font-bold">
        {value}
      </span>
      <span className="text-[10px] font-medium tracking-[0.06em] text-subtle uppercase">
        {label}
      </span>
    </div>
  )
}

export type WorkoutDetailsContentProps = {
  details: WorkoutDetails
  onRemoveSet?: (setId: string) => void
  onRemoveExercise?: (workoutExerciseId: string) => void
}

export const WorkoutDetailsContent = ({
  details,
  onRemoveSet,
  onRemoveExercise,
}: WorkoutDetailsContentProps) => {
  const [openIds, setOpenIds] = useState<Set<string>>(() => new Set())

  const toggleExercise = (id: string) => {
    setOpenIds((current) => {
      const next = new Set(current)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const groups = new Map<string, typeof details.exercises>()
  for (const exercise of details.exercises) {
    const current = groups.get(exercise.muscle) ?? []
    current.push(exercise)
    groups.set(exercise.muscle, current)
  }

  return (
    <>
      <div className="flex items-center gap-2">
        <Badge variant="outline">{details.relative}</Badge>
        <span className="ml-auto text-[12px] text-subtle">
          {formatShortDate(details.startedAt)}
        </span>
      </div>

      <div className="grid grid-cols-3 gap-1.75">
        <DetailStat
          label="время"
          value={formatWorkoutDuration(details.durationSec)}
        />
        <DetailStat
          label="упражнения"
          value={String(details.exercises.length)}
        />
        <DetailStat
          label="подходы"
          value={`${details.doneSets} / ${details.totalSets}`}
        />
      </div>

      {details.exercises.length > 0 ? (
        <div className="flex flex-col gap-4">
          {[...groups.entries()].map(([muscle, exercises]) => (
            <section key={muscle} className="flex flex-col gap-2">
              <div className="flex items-baseline justify-between gap-2 px-0.5">
                <span className="eyebrow">{muscle}</span>
                <span className="text-[11.5px] text-subtle">
                  {exercises.length} упражн.
                </span>
              </div>

              <div className="flex flex-col gap-2">
                {exercises.map((exercise) => {
                  const doneCount = exercise.sets.filter(
                    (set) => set.done,
                  ).length

                  return (
                    <Card key={exercise.id} size="sm" className="gap-2">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          aria-expanded={openIds.has(exercise.id)}
                          onClick={() => toggleExercise(exercise.id)}
                          className="flex min-w-0 flex-1 items-center gap-2 text-left"
                        >
                          <h4 className="min-w-0 flex-1 truncate text-[14.5px] font-semibold">
                            {exercise.name}
                          </h4>
                          <span className="shrink-0 text-[12px] text-subtle">
                            {doneCount} / {exercise.sets.length}
                          </span>
                          <ChevronDown
                            size={16}
                            className={cn(
                              'shrink-0 text-subtle transition-transform',
                              openIds.has(exercise.id) && 'rotate-180',
                            )}
                          />
                        </button>
                        {onRemoveExercise ? (
                          <IconButton
                            label={`Удалить упражнение ${exercise.name}`}
                            variant="ghost"
                            size="icon-xs"
                            className="shrink-0 text-subtle hover:text-danger"
                            onClick={() =>
                              onRemoveExercise(exercise.id)
                            }
                          >
                            <Trash2 size={14} />
                          </IconButton>
                        ) : null}
                      </div>

                      {openIds.has(exercise.id) ? (
                        <div className="flex flex-col gap-1">
                        {exercise.sets.map((set, index) => (
                          <div
                            key={set.id}
                            className="flex items-center gap-2.5"
                          >
                            <span className="tabular w-5 shrink-0 text-center text-[12px] text-subtle">
                              {index + 1}
                            </span>
                            <span className="tabular flex-1 text-[13.5px] font-semibold">
                              {exercise.loadType === 'duration'
                                ? formatClock(set.reps)
                                : exercise.loadType === 'bodyweight'
                                  ? `${set.reps} повторений`
                                  : `${formatWeight(set.weight)} кг × ${set.reps}`}
                            </span>
                            {set.done ? (
                              <Check
                                size={12}
                                className="text-primary"
                                strokeWidth={3}
                              />
                            ) : (
                              <span className="text-[11px] text-subtle">
                                не выполнен
                              </span>
                            )}
                            {onRemoveSet ? (
                              <IconButton
                                label={`Удалить подход ${index + 1}`}
                                variant="ghost"
                                size="icon-xs"
                                className="text-subtle hover:text-danger"
                                onClick={() => onRemoveSet(set.id)}
                              >
                                <Trash2 size={14} />
                              </IconButton>
                            ) : null}
                          </div>
                        ))}
                        </div>
                      ) : null}
                    </Card>
                  )
                })}
              </div>
            </section>
          ))}
        </div>
      ) : (
        <p className="py-4 text-center text-[12.5px] text-subtle">
          В этой тренировке нет упражнений.
        </p>
      )}
    </>
  )
}
