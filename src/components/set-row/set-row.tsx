import { Check, Trash2 } from 'lucide-react'
import type { ExerciseLoadType, WorkoutSet } from '@/types'
import { formatClock, formatWeight } from '@/lib/format'
import { IconButton } from '@/components/icon-button'
import { NumberStepper } from '@/components/number-stepper'
import { cn } from '@/lib/utils'

export type SetRowProps = {
  index: number
  set: WorkoutSet
  loadType: ExerciseLoadType
  onToggle: () => void
  onChange: (patch: Partial<Pick<WorkoutSet, 'weight' | 'reps'>>) => void
  onRemove?: () => void
}

export const SetRow = ({
  index,
  set,
  loadType,
  onToggle,
  onChange,
  onRemove,
}: SetRowProps) => {
  const isDuration = loadType === 'duration'
  const hasRemove = Boolean(onRemove)

  return (
    <div
      className={cn(
        'grid items-center gap-1',
        isDuration
          ? hasRemove
            ? 'grid-cols-[18px_minmax(0,1fr)_40px_40px]'
            : 'grid-cols-[18px_minmax(0,1fr)_40px]'
          : hasRemove
            ? 'grid-cols-[18px_minmax(0,1fr)_minmax(0,1fr)_40px_40px]'
            : 'grid-cols-[18px_minmax(0,1fr)_minmax(0,1fr)_40px]',
      )}
    >
      <span
        className={cn(
          'tabular text-center text-[13px] font-semibold text-subtle',
          set.done && 'text-primary',
        )}
      >
        {index}
      </span>
      {isDuration ? (
        <NumberStepper
          value={set.reps}
          step={5}
          max={3600}
          size="sm"
          format={formatClock}
          label={`длительность, подход ${index}`}
          className={set.done ? 'opacity-55' : undefined}
          onChange={(reps) => onChange({ reps })}
        />
      ) : (
        <>
          <NumberStepper
            value={set.weight}
            step={2.5}
            min={-500}
            max={500}
            size="sm"
            format={formatWeight}
            label={`вес, подход ${index}`}
            allowNegative
            className={set.done ? 'opacity-55' : undefined}
            onChange={(weight) => onChange({ weight })}
          />
          <NumberStepper
            value={set.reps}
            step={1}
            max={100}
            size="sm"
            label={`повторы, подход ${index}`}
            className={set.done ? 'opacity-55' : undefined}
            onChange={(reps) => onChange({ reps })}
          />
        </>
      )}
      <IconButton
        label={
          set.done
            ? 'Отметить подход невыполненным'
            : 'Отметить подход выполненным'
        }
        aria-pressed={set.done}
        variant={set.done ? 'default' : 'secondary'}
        onClick={onToggle}
        className={cn(
          'size-10 rounded-[12px] shadow-none',
          set.done
            ? 'border-primary bg-primary text-primary-foreground'
            : 'border-border bg-secondary text-transparent hover:border-primary/35 hover:bg-secondary hover:text-primary/35',
        )}
      >
        <Check size={17} strokeWidth={3} />
      </IconButton>
      {onRemove ? (
        <IconButton
          label={`Удалить подход ${index}`}
          variant="ghost"
          size="icon-xs"
          className="text-subtle hover:text-danger"
          onClick={onRemove}
        >
          <Trash2 size={15} />
        </IconButton>
      ) : null}
    </div>
  )
};
