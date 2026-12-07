import { useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import {
  BottomSheet,
  Card,
  ConfirmDialog,
  IconButton,
  SectionHead,
  WorkoutDetailsContent,
} from '@/components'
import { toast } from 'sonner'
import {
  currentPlainDate,
  plainDateFromKey,
  yearMonthFromInstant,
} from '@/lib/datetime'
import {
  getLatestWorkoutStartedAt,
  listWorkoutCalendar,
  listWorkoutDetailsByDay,
  removeExerciseFromWorkout,
  removeSet,
} from '@/lib/db/repositories'
import { cn } from '@/lib/utils'

const WEEKDAYS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс']

const currentMonth = (): Temporal.PlainYearMonth =>
  currentPlainDate().toPlainYearMonth()

const monthTitle = (month: Temporal.PlainYearMonth): string => {
  const formatted = month.toPlainDate({ day: 1 }).toLocaleString('ru-RU', {
    month: 'long',
    year: 'numeric',
  })
  return formatted.charAt(0).toUpperCase() + formatted.slice(1)
}

const dayTitle = (dateKey: string): string => {
  const formatted = plainDateFromKey(dateKey).toLocaleString('ru-RU', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  })
  return formatted.charAt(0).toUpperCase() + formatted.slice(1)
}

const dateKeyOf = (
  month: Temporal.PlainYearMonth,
  day: number,
): string => month.toPlainDate({ day }).toString()

type MonthGrid = {
  weeks: number
  cells: Array<number | null>
}

const buildMonthGrid = (month: Temporal.PlainYearMonth): MonthGrid => {
  // ISO dayOfWeek: 1 = понедельник … 7 = воскресенье,
  // а сетка начинается с понедельника (индекс 0).
  const leadingEmpty = month.toPlainDate({ day: 1 }).dayOfWeek - 1
  const daysInMonth = month.daysInMonth
  const weeks = Math.max(6, Math.ceil((leadingEmpty + daysInMonth) / 7))
  const cells = Array.from({ length: weeks * 7 }, (_, index) => {
    const day = index - leadingEmpty + 1
    return day >= 1 && day <= daysInMonth ? day : null
  })

  return { weeks, cells }
}

export const WorkoutCalendar = () => {
  const latestWorkout = useLiveQuery(
    () => getLatestWorkoutStartedAt(),
    [],
  )
  const [selectedMonth, setSelectedMonth] =
    useState<Temporal.PlainYearMonth | null>(null)
  const month = useMemo(
    () =>
      selectedMonth ??
      (latestWorkout
        ? yearMonthFromInstant(latestWorkout)
        : currentMonth()),
    [selectedMonth, latestWorkout],
  )

  const grid = useMemo(() => buildMonthGrid(month), [month])
  const days = useLiveQuery(
    () => listWorkoutCalendar(month),
    [month],
    [],
  )
  const [selectedDay, setSelectedDay] = useState<string | null>(null)
  const [pendingSetId, setPendingSetId] = useState<string | null>(null)
  const [pendingExerciseId, setPendingExerciseId] = useState<
    string | null
  >(null)
  const dayDetails = useLiveQuery(
    () =>
      selectedDay
        ? listWorkoutDetailsByDay(selectedDay)
        : Promise.resolve([]),
    [selectedDay],
  )

  const counts = useMemo(
    () => new Map(days.map((day) => [day.dateKey, day.count])),
    [days],
  )

  const todayKey = currentPlainDate().toString()
  const totalWorkouts = days.reduce((sum, day) => sum + day.count, 0)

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
    <Card className="gap-2.5 p-3">
      <SectionHead
        title={monthTitle(month)}
        subtitle={`Тренировок: ${totalWorkouts}`}
        action={
          <div className="flex items-center gap-0.5">
            <IconButton
              label="Предыдущий месяц"
              variant="ghost"
              size="icon-xs"
              onClick={() =>
                setSelectedMonth(month.add({ months: -1 }))
              }
            >
              <ChevronLeft size={13} />
            </IconButton>
            <IconButton
              label="Следующий месяц"
              variant="ghost"
              size="icon-xs"
              onClick={() =>
                setSelectedMonth(month.add({ months: 1 }))
              }
            >
              <ChevronRight size={13} />
            </IconButton>
          </div>
        }
      />

      <div className="flex flex-col gap-1">
        <div className="grid grid-cols-7 gap-1">
          {WEEKDAYS.map((day) => (
            <span
              key={day}
              className="text-center text-[11.5px] font-medium text-subtle"
            >
              {day}
            </span>
          ))}
        </div>

        <div className="grid w-full grid-cols-7 gap-1">
          {grid.cells.map((day, index) => {
            if (day === null) {
              return (
                <span
                  key={`empty-${String(index)}`}
                  className="aspect-square w-full"
                />
              )
            }

            const dateKey = dateKeyOf(month, day)
            const count = counts.get(dateKey) ?? 0
            const isToday = dateKey === todayKey

            return (
              <button
                key={dateKey}
                type="button"
                disabled={count === 0}
                onClick={() => setSelectedDay(dateKey)}
                title={
                  count > 0
                    ? `${day}.${String(month.month).padStart(
                        2,
                        '0',
                      )}.${month.year} — тренировок: ${count}`
                    : `${day}.${String(month.month).padStart(
                        2,
                        '0',
                      )}.${month.year}`
                }
                className={cn(
                  'relative flex aspect-square w-full items-center justify-center rounded-[8px] border border-transparent text-[14.5px] font-medium',
                  count > 0
                    ? 'cursor-pointer border-primary/45 bg-primary/20 font-semibold text-primary transition-colors hover:bg-primary/30'
                    : 'text-muted-foreground',
                  isToday && 'border-2 border-violet',
                )}
              >
                <span className="tabular">{day}</span>
              </button>
            )
          })}
        </div>
      </div>

      <BottomSheet
        open={selectedDay !== null}
        onOpenChange={(open) => {
          if (!open) setSelectedDay(null)
        }}
        title={selectedDay ? dayTitle(selectedDay) : 'Тренировка'}
        description={
          dayDetails
            ? `Тренировок: ${dayDetails.length}`
            : 'Загружаем данные…'
        }
      >
        {dayDetails === undefined ? (
          <p className="py-4 text-center text-[12.5px] text-subtle">
            Загружаем тренировку…
          </p>
        ) : dayDetails.length === 0 ? (
          <p className="py-4 text-center text-[12.5px] text-subtle">
            За этот день тренировок не найдено.
          </p>
        ) : (
          <div className="flex flex-col gap-4">
            {dayDetails.map((details, index) => (
              <div key={details.id} className="flex flex-col gap-3">
                {index > 0 ? (
                  <div className="border-t border-border" />
                ) : null}
                <WorkoutDetailsContent
                  details={details}
                  onRemoveSet={setPendingSetId}
                  onRemoveExercise={setPendingExerciseId}
                />
              </div>
            ))}
          </div>
        )}
      </BottomSheet>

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
    </Card>
  )
}
