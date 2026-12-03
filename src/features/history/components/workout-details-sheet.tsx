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
  onRemoveSet?: (setId: string) => void
  onRemoveExercise?: (workoutExerciseId: string) => void
}

export const WorkoutDetailsSheet = ({
  open,
  onOpenChange,
  details,
  onRemoveSet,
  onRemoveExercise,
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
        <WorkoutDetailsContent
          details={details}
          onRemoveSet={onRemoveSet}
          onRemoveExercise={onRemoveExercise}
        />
      ) : details === null ? (
        <p className="py-4 text-center text-[12.5px] text-subtle">
          Тренировка не найдена.
        </p>
      ) : (
        <p className="py-4 text-center text-[12.5px] text-subtle">
          Загружаем тренировку…
        </p>
      )}
    </BottomSheet>
  )
}
