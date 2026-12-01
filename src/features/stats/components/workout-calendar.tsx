import { useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Card, IconButton, SectionHead } from '@/components'
import {
  getLatestWorkoutStartedAt,
  listWorkoutCalendar,
} from '@/lib/db/repositories'
import { cn } from '@/lib/utils'

const WEEKDAYS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс']

const startOfMonth = (date = new Date()): Date =>
  new Date(date.getFullYear(), date.getMonth(), 1)

const addMonths = (date: Date, delta: number): Date =>
  new Date(date.getFullYear(), date.getMonth() + delta, 1)

const monthTitle = (date: Date): string => {
  const formatted = new Intl.DateTimeFormat('ru-RU', {
    month: 'long',
    year: 'numeric',
  }).format(date)
  return formatted.charAt(0).toUpperCase() + formatted.slice(1)
}

const dateKeyOf = (
  year: number,
  monthIndex: number,
  day: number,
): string =>
  `${year}-${String(monthIndex + 1).padStart(2, '0')}-${String(
    day,
  ).padStart(2, '0')}`

type MonthGrid = {
  weeks: number
  cells: Array<number | null>
}

const buildMonthGrid = (date: Date): MonthGrid => {
  const year = date.getFullYear()
  const monthIndex = date.getMonth()
  const firstWeekday = (new Date(year, monthIndex, 1).getDay() + 6) % 7
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate()
  const weeks = Math.max(6, Math.ceil((firstWeekday + daysInMonth) / 7))
  const cells = Array.from({ length: weeks * 7 }, (_, index) => {
    const day = index - firstWeekday + 1
    return day >= 1 && day <= daysInMonth ? day : null
  })

  return { weeks, cells }
}

export const WorkoutCalendar = () => {
  const latestWorkout = useLiveQuery(
    () => getLatestWorkoutStartedAt(),
    [],
  )
  const [selectedMonth, setSelectedMonth] = useState<Date | null>(null)
  const month = useMemo(
    () =>
      selectedMonth ??
      (latestWorkout
        ? startOfMonth(new Date(latestWorkout))
        : startOfMonth()),
    [selectedMonth, latestWorkout],
  )

  const grid = useMemo(() => buildMonthGrid(month), [month])
  const days = useLiveQuery(
    () => listWorkoutCalendar(month),
    [month],
    [],
  )

  const counts = useMemo(
    () => new Map(days.map((day) => [day.dateKey, day.count])),
    [days],
  )

  const year = month.getFullYear()
  const monthIndex = month.getMonth()
  const today = new Date()
  const todayKey = dateKeyOf(
    today.getFullYear(),
    today.getMonth(),
    today.getDate(),
  )
  const totalWorkouts = days.reduce((sum, day) => sum + day.count, 0)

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
              onClick={() => setSelectedMonth(addMonths(month, -1))}
            >
              <ChevronLeft size={13} />
            </IconButton>
            <IconButton
              label="Следующий месяц"
              variant="ghost"
              size="icon-xs"
              onClick={() => setSelectedMonth(addMonths(month, 1))}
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
              className="text-center text-[10px] font-medium text-subtle"
            >
              {day}
            </span>
          ))}
        </div>

        <div
          className="grid w-full grid-cols-7 gap-1"
        >
          {grid.cells.map((day, index) => {
            if (day === null) {
              return (
                <span
                  key={`empty-${String(index)}`}
                  className="aspect-square w-full"
                />
              )
            }

            const dateKey = dateKeyOf(year, monthIndex, day)
            const count = counts.get(dateKey) ?? 0
            const isToday = dateKey === todayKey

            return (
              <div
                key={dateKey}
                title={
                  count > 0
                    ? `${day}.${String(monthIndex + 1).padStart(
                        2,
                        '0',
                      )}.${year} — тренировок: ${count}`
                    : `${day}.${String(monthIndex + 1).padStart(
                        2,
                        '0',
                      )}.${year}`
                }
                className={cn(
                  'relative flex aspect-square w-full items-center justify-center rounded-[8px] border border-transparent text-[13px] font-medium',
                  count > 0
                    ? 'border-primary/45 bg-primary/20 font-semibold text-primary'
                    : 'text-muted-foreground',
                  isToday && 'border-2 border-violet',
                )}
              >
                <span className="tabular">{day}</span>
              </div>
            )
          })}
        </div>
      </div>

      <div className="flex items-center gap-1 text-[9.5px] text-subtle">
        <span className="size-2 rounded-[3px] border border-primary/45 bg-primary/20" />
        тренировка
        <span className="ml-auto flex items-center gap-1">
          <span className="size-2.5 rounded-[3px] border-2 border-violet" />
          сегодня
        </span>
      </div>
    </Card>
  )
}
