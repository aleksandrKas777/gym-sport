import { Trash2 } from 'lucide-react'
import { IconButton } from '@/components'
import {
  formatShortDate,
  formatWorkoutDuration,
} from '@/lib/format'
import type { WorkoutHistoryItem } from '@/types'

export type WorkoutHistoryRowProps = {
  item: WorkoutHistoryItem
  onOpen: () => void
  onDelete: () => void
}

export const WorkoutHistoryRow = ({
  item,
  onOpen,
  onDelete,
}: WorkoutHistoryRowProps) => {
  return (
    <div className="flex items-start gap-2.5 px-3.5 py-3">
      <button
        type="button"
        className="flex min-w-0 flex-1 flex-col gap-1 text-left"
        onClick={onOpen}
      >
        <span className="flex items-baseline gap-2">
          <span className="tabular text-[12.5px] font-semibold">
            {formatShortDate(item.startedAt)}
          </span>
          <span className="text-[10.5px] text-subtle">
            {item.relative}
          </span>
        </span>
        <span className="text-[10.5px] leading-relaxed text-subtle">
          {item.exerciseCount} упражн. · {item.doneSets} подх. ·{' '}
          {formatWorkoutDuration(item.durationSec)}
        </span>
      </button>
      <IconButton
        label={`Удалить тренировку ${formatShortDate(item.startedAt)}`}
        variant="ghost"
        size="icon-sm"
        className="shrink-0 text-subtle hover:text-danger"
        onClick={onDelete}
      >
        <Trash2 size={15} />
      </IconButton>
    </div>
  )
}
