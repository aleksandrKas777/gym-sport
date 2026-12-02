import { BottomSheet, WorkoutDetailsContent } from '@/components'
import { formatLongDate } from '@/lib/format'
import type { WorkoutDetails } from '@/types'

const dateLabel = (iso: string): string => {
  const formatted = formatLongDate(iso)
  return formatted.charAt(0).toUpperCase() + formatted.slice(1)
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
        <WorkoutDetailsContent details={details} />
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
