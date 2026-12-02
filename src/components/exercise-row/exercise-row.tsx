import { Check, ChevronRight, Dumbbell } from 'lucide-react'
import type { Exercise, ExercisePerformanceTone } from '@/types'
import { exerciseLoadTypeLabel } from '@/lib/db/schema'
import { cn } from '@/lib/utils'

export type ExerciseRowProps = {
  exercise: Exercise
  added?: boolean
  hint?: string
  hintRelative?: string
  hintTone?: ExercisePerformanceTone
  onClick?: () => void
  className?: string
}

export const ExerciseRow = ({
  exercise,
  added = false,
  hint,
  hintRelative,
  hintTone,
  onClick,
  className,
}: ExerciseRowProps) => {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'flex w-full items-center gap-3 px-3.5 py-3 text-left transition-colors hover:bg-white/[0.035] active:bg-white/6',
        className,
      )}
    >
      <span className="grid size-9.5 shrink-0 place-items-center rounded-[11px] border border-border bg-secondary text-muted-foreground">
        <Dumbbell size={17} />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="truncate text-[15px] font-semibold">
          {exercise.name}
        </span>
        <span className="truncate text-[12.5px] text-subtle">
          {exercise.muscle} · {exerciseLoadTypeLabel(exercise.loadType)}
        </span>
        {hintRelative ? (
          <span className="truncate text-[11.5px] text-subtle/80">
            Выполнялось{' '}
            <span
              className={cn(
                hintTone === 'fresh' && 'text-success',
                hintTone === 'recent' && 'text-warning',
                hintTone === 'stale' && 'text-danger',
                hintTone === 'muted' && 'text-subtle',
              )}
            >
              {hintRelative}
            </span>
            {hint ? ` · ${hint}` : ''}
          </span>
        ) : hint ? (
          <span className="truncate text-[11.5px] text-subtle/80">
            {hint}
          </span>
        ) : null}
      </span>
      {added ? (
        <span className="grid size-6.5 shrink-0 place-items-center rounded-full bg-primary/12 text-primary">
          <Check size={15} strokeWidth={3} />
        </span>
      ) : (
        <ChevronRight size={16} className="shrink-0 text-subtle" />
      )}
    </button>
  )
};
