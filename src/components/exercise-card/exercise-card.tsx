import { useState } from 'react'
import { Check, ChevronDown, Plus, Timer, Trash2 } from 'lucide-react'
import type { WorkoutExercise } from '@/types'
import { exerciseLoadTypeLabel } from '@/lib/db/schema'
import { formatClock } from '@/lib/format'
import { IconButton } from '@/components/icon-button'
import { Card } from '@/components/card'
import { Progress } from '@/components/progress'
import { SetRow } from '@/components/set-row'
import { cn } from '@/lib/utils'

export type ExerciseCardProps = {
  exercise: WorkoutExercise
  index: number
  rest?: { left: number; total: number } | null
  onToggleSet: (setId: string) => void
  onChangeSet: (
    setId: string,
    patch: Partial<{ weight: number; reps: number }>,
  ) => void
  onAddSet: () => void
  onRemoveSet?: (setId: string) => void
  onRemove?: () => void
  onAddRest?: () => void
  className?: string
}

export const ExerciseCard = ({
  exercise,
  index,
  rest,
  onToggleSet,
  onChangeSet,
  onAddSet,
  onRemoveSet,
  onRemove,
  onAddRest,
  className,
}: ExerciseCardProps) => {
  const [open, setOpen] = useState(true)
  const hasRemove = Boolean(onRemoveSet)
  const completed =
    exercise.sets.length > 0 && exercise.sets.every((set) => set.done)
  const doneCount = exercise.sets.filter((set) => set.done).length

  return (
    <Card className={cn('gap-2.5', className)}>
      <div className="flex items-center gap-2.5">
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen((current) => !current)}
          className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
        >
          <span
            className={cn(
              'grid size-7 shrink-0 place-items-center rounded-[9px] border border-border bg-secondary font-mono text-[12px] font-semibold text-subtle',
              completed &&
                'border-primary bg-primary text-primary-foreground',
            )}
          >
            {completed ? (
              <Check size={13} strokeWidth={3} />
            ) : (
              String(index).padStart(2, '0')
            )}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[16px] font-semibold">
              {exercise.name}
            </span>
            <span className="block truncate text-[12.5px] text-subtle">
              {exercise.muscle} ·{' '}
              {exerciseLoadTypeLabel(exercise.loadType)}
              {exercise.comment ? ` · ${exercise.comment}` : ''} ·{' '}
              {doneCount}/{exercise.sets.length}
            </span>
          </span>
          <ChevronDown
            size={18}
            className={cn(
              'shrink-0 text-subtle transition-transform',
              open && 'rotate-180',
            )}
          />
        </button>
        {onRemove ? (
          <IconButton
            label={`Удалить упражнение ${exercise.name}`}
            variant="ghost"
            size="icon-sm"
            className="shrink-0 text-subtle hover:text-danger"
            onClick={onRemove}
          >
            <Trash2 size={16} />
          </IconButton>
        ) : null}
      </div>

      {rest ? (
        <div className="rounded-[10px] border border-primary/35 bg-[linear-gradient(120deg,rgba(215,255,62,0.10),rgba(215,255,62,0.02))] px-3 pt-2.5 pb-3">
          <div className="mb-2 flex items-center gap-1.5">
            <span className="inline-flex items-center gap-1.25 text-[12px] font-semibold tracking-[0.06em] text-muted-foreground uppercase">
              <Timer size={13} />
              Отдых
            </span>
            <strong className="tabular ml-auto text-sm font-bold tracking-[0.02em] text-primary">
              {formatClock(rest.left)}
            </strong>
            <button
              type="button"
              onClick={onAddRest}
              className="h-5.5 rounded-md bg-primary/12 px-1.75 text-[12px] font-semibold text-primary transition-colors hover:bg-primary/20"
            >
              +30 с
            </button>
          </div>
          <Progress value={(rest.left / rest.total) * 100} />
        </div>
      ) : null}

      {open ? (
        <>
          <div
            className={cn(
              'grid gap-1 py-0.5 text-[10.5px] font-semibold tracking-[0.08em] text-subtle uppercase',
              exercise.loadType === 'duration'
                ? hasRemove
                  ? 'grid-cols-[18px_minmax(0,1fr)_40px_40px]'
                  : 'grid-cols-[18px_minmax(0,1fr)_40px]'
                : hasRemove
                  ? 'grid-cols-[18px_minmax(0,1fr)_minmax(0,1fr)_40px_40px]'
                  : 'grid-cols-[18px_minmax(0,1fr)_minmax(0,1fr)_40px]',
            )}
          >
            <span className="text-center">#</span>
            {exercise.loadType === 'duration' ? (
              <span className="text-center">Длительность</span>
            ) : (
              <>
                <span className="text-center">Вес, кг</span>
                <span className="text-center">Повторы</span>
              </>
            )}
            <span />
            {hasRemove ? <span /> : null}
          </div>

          <div className="flex flex-col gap-1.5">
            {exercise.sets.map((set, setIndex) => (
              <SetRow
                key={set.id}
                index={setIndex + 1}
                set={set}
                loadType={exercise.loadType}
                onToggle={() => onToggleSet(set.id)}
                onChange={(patch) => onChangeSet(set.id, patch)}
                onRemove={
                  onRemoveSet ? () => onRemoveSet(set.id) : undefined
                }
              />
            ))}
          </div>

          <button
            type="button"
            onClick={onAddSet}
            className="mt-0.5 flex h-9 w-full items-center justify-center gap-1.5 rounded-[10px] border border-dashed border-input text-[14px] font-medium text-muted-foreground transition-colors hover:border-primary/35 hover:bg-primary/4 hover:text-primary"
          >
            <Plus size={14} strokeWidth={2.5} />
            Добавить подход
          </button>
        </>
      ) : null}
    </Card>
  )
};
