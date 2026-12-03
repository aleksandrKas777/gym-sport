import { useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { History, LoaderCircle } from 'lucide-react'
import { toast } from 'sonner'
import {
  Card,
  ConfirmDialog,
  EmptyState,
  PageHeader,
} from '@/components'
import {
  deleteWorkout,
  getWorkoutDetails,
  listWorkoutHistory,
  removeExerciseFromWorkout,
  removeSet,
} from '@/lib/db/repositories'
import {
  formatLongDate,
  formatShortDate,
} from '@/lib/format'
import { yearMonthFromInstant } from '@/lib/datetime'
import type { WorkoutHistoryItem } from '@/types'
import { WorkoutDetailsSheet } from './workout-details-sheet'
import { WorkoutHistoryRow } from './workout-history-row'

const monthKey = (iso: string): string =>
  yearMonthFromInstant(iso).toString()

const monthLabel = (iso: string): string => {
  const formatted = yearMonthFromInstant(iso)
    .toPlainDate({ day: 1 })
    .toLocaleString('ru-RU', {
      month: 'long',
      year: 'numeric',
    })
  return formatted.charAt(0).toUpperCase() + formatted.slice(1)
}

export const HistoryPage = () => {
  const items = useLiveQuery(() => listWorkoutHistory(), [])
  const [pendingDelete, setPendingDelete] =
    useState<WorkoutHistoryItem | null>(null)
  const [selectedWorkoutId, setSelectedWorkoutId] = useState<
    string | null
  >(null)
  const [pendingSetId, setPendingSetId] = useState<string | null>(null)
  const [pendingExerciseId, setPendingExerciseId] = useState<
    string | null
  >(null)

  const details = useLiveQuery(
    () =>
      selectedWorkoutId
        ? getWorkoutDetails(selectedWorkoutId)
        : Promise.resolve(null),
    [selectedWorkoutId],
  )

  const groups = useMemo(() => {
    const map = new Map<
      string,
      { key: string; label: string; items: WorkoutHistoryItem[] }
    >()

    for (const item of items ?? []) {
      const key = monthKey(item.startedAt)
      const group = map.get(key) ?? {
        key,
        label: monthLabel(item.startedAt),
        items: [],
      }
      group.items.push(item)
      map.set(key, group)
    }

    return [...map.values()]
  }, [items])

  const handleDelete = async () => {
    if (!pendingDelete) return

    try {
      const deleted = await deleteWorkout(pendingDelete.id)
      if (deleted) {
        toast.success('Тренировка удалена', {
          description: formatShortDate(pendingDelete.startedAt),
        })
      }
    } catch (cause) {
      toast.error('Не удалось удалить тренировку', {
        description:
          cause instanceof Error ? cause.message : 'Неизвестная ошибка',
      })
    }
  }

  const handleRemoveSet = async () => {
    if (!pendingSetId) return
    try {
      await removeSet(pendingSetId)
      toast.success('Подход удалён')
    } catch (cause) {
      toast.error('Не удалось удалить подход', {
        description:
          cause instanceof Error ? cause.message : 'Неизвестная ошибка',
      })
    }
  }

  const handleRemoveExercise = async () => {
    if (!pendingExerciseId) return
    try {
      await removeExerciseFromWorkout(pendingExerciseId)
      toast.success('Упражнение удалено из тренировки')
    } catch (cause) {
      toast.error('Не удалось удалить упражнение', {
        description:
          cause instanceof Error ? cause.message : 'Неизвестная ошибка',
      })
    }
  }

  return (
    <div className="screen-glow flex h-full min-h-0 flex-col">
      <PageHeader
        title="История"
        action={
          <div className="flex flex-col items-end leading-none">
            <span className="tabular text-[22px] font-bold">
              {items?.length ?? 0}
            </span>
            <span className="mt-1 text-[11px] text-subtle">
              тренировок
            </span>
          </div>
        }
      />

      <div className="scroll-y min-h-0 flex-1">
        {items === undefined ? (
          <Card className="mx-4 mt-2 flex-row items-center justify-center gap-2 py-8">
            <LoaderCircle size={18} className="animate-spin text-primary" />
            <span className="text-[13.5px] text-subtle">
              Загружаем историю…
            </span>
          </Card>
        ) : items.length === 0 ? (
          <div className="px-4 pt-2">
            <EmptyState
              icon={<History size={20} />}
              title="Пока нет тренировок"
              description="Заверши первую тренировку — она появится здесь."
            />
          </div>
        ) : (
          <div className="flex flex-col gap-3 px-4 pt-1 pb-6">
            {groups.map((group) => (
              <div
                key={group.key}
                className="flex flex-col gap-1.5"
              >
                <span className="eyebrow px-0.5">{group.label}</span>
                <Card className="gap-0 overflow-hidden p-0">
                  <div className="divide-y divide-border">
                    {group.items.map((item) => (
                      <WorkoutHistoryRow
                        key={item.id}
                        item={item}
                        onOpen={() => setSelectedWorkoutId(item.id)}
                        onDelete={() => setPendingDelete(item)}
                      />
                    ))}
                  </div>
                </Card>
              </div>
            ))}
          </div>
        )}
      </div>

      <WorkoutDetailsSheet
        open={selectedWorkoutId !== null}
        onOpenChange={(open) => {
          if (!open) setSelectedWorkoutId(null)
        }}
        details={details}
        onRemoveSet={setPendingSetId}
        onRemoveExercise={setPendingExerciseId}
      />

      <ConfirmDialog
        open={pendingDelete !== null}
        onOpenChange={(open) => {
          if (!open) setPendingDelete(null)
        }}
        title="Удалить тренировку?"
        description={
          pendingDelete
            ? `Тренировка от ${formatLongDate(
                pendingDelete.startedAt,
              )} исчезнет из статистики и графиков.`
            : undefined
        }
        confirmLabel="Удалить"
        tone="danger"
        onConfirm={handleDelete}
      />

      <ConfirmDialog
        open={pendingSetId !== null}
        onOpenChange={(open) => {
          if (!open) setPendingSetId(null)
        }}
        title="Удалить подход?"
        description="Подход исчезнет из тренировки и статистики."
        confirmLabel="Удалить"
        tone="danger"
        onConfirm={handleRemoveSet}
      />

      <ConfirmDialog
        open={pendingExerciseId !== null}
        onOpenChange={(open) => {
          if (!open) setPendingExerciseId(null)
        }}
        title="Удалить упражнение?"
        description="Упражнение и все его подходы исчезнут из тренировки и статистики."
        confirmLabel="Удалить"
        tone="danger"
        onConfirm={handleRemoveExercise}
      />
    </div>
  )
}
