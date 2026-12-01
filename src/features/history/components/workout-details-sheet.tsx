import { Check } from 'lucide-react'
import { Badge, BottomSheet, Card } from '@/components'
import {
  formatLongDate,
  formatShortDate,
  formatWeight,
  formatWorkoutDuration,
} from '@/lib/format'
import type { WorkoutDetails } from '@/types'

const dateLabel = (iso: string): string => {
  const formatted = formatLongDate(iso)
  return formatted.charAt(0).toUpperCase() + formatted.slice(1)
}

const DetailStat = ({
  label,
  value,
}: {
  label: string
  value: string
}) => {
  return (
    <div className="flex min-w-0 flex-col gap-0.5 rounded-[12px] border border-border bg-secondary/50 px-2.5 py-2">
      <span className="tabular truncate text-[13px] leading-tight font-bold">
        {value}
      </span>
      <span className="text-[8.5px] font-medium tracking-[0.06em] text-subtle uppercase">
        {label}
      </span>
    </div>
  )
}

export type WorkoutDetailsSheetProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  details: WorkoutDetails | null | undefined
}

export const WorkoutDetailsSheet = ({
  open,
  onOpenChange,
  details,
}: WorkoutDetailsSheetProps) => {
  return (
    <BottomSheet
      open={open}
      onOpenChange={onOpenChange}
      title="Тренировка"
      description={
        details ? dateLabel(details.startedAt) : 'Загружаем данные…'
      }
    >
      {details ? (
        <>
          <div className="flex items-center gap-2">
            <Badge variant="outline">{details.relative}</Badge>
            <span className="ml-auto text-[10.5px] text-subtle">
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
            <div className="flex flex-col gap-2">
              {details.exercises.map((exercise) => {
                const doneCount = exercise.sets.filter(
                  (set) => set.done,
                ).length

                return (
                  <Card key={exercise.id} size="sm" className="gap-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h4 className="truncate text-[13px] font-semibold">
                          {exercise.name}
                        </h4>
                        <p className="text-[10.5px] text-subtle">
                          {exercise.muscle}
                        </p>
                      </div>
                      <span className="shrink-0 text-[10.5px] text-subtle">
                        {doneCount} / {exercise.sets.length}
                      </span>
                    </div>

                    <div className="flex flex-col gap-1">
                      {exercise.sets.map((set, index) => (
                        <div
                          key={set.id}
                          className="flex items-center gap-2.5"
                        >
                          <span className="tabular w-5 shrink-0 text-center text-[10.5px] text-subtle">
                            {index + 1}
                          </span>
                          <span className="tabular flex-1 text-[12px] font-semibold">
                            {exercise.loadType === 'bodyweight'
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
                            <span className="text-[9.5px] text-subtle">
                              не выполнен
                            </span>
                          )}
                        </div>
                      ))}
                    </div>
                  </Card>
                )
              })}
            </div>
          ) : (
            <p className="py-4 text-center text-[11px] text-subtle">
              В этой тренировке нет упражнений.
            </p>
          )}
        </>
      ) : details === null ? (
        <p className="py-4 text-center text-[11px] text-subtle">
          Тренировка не найдена.
        </p>
      ) : (
        <p className="py-4 text-center text-[11px] text-subtle">
          Загружаем тренировку…
        </p>
      )}
    </BottomSheet>
  )
}
