import { useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { CalendarDays, LoaderCircle } from 'lucide-react'
import {
  Badge,
  BarChart,
  Card,
  IconButton,
  PageHeader,
  SectionHead,
  SegmentedControl,
  StatTile,
} from '@/components'
import { getStatsData } from '@/lib/db/stats'
import type { Period } from '@/types'
import { ExerciseProgressCard } from './exercise-progress-card'
import { WorkoutCalendar } from './workout-calendar'

const PERIOD_OPTIONS: { value: Period; label: string }[] = [
  { value: 'week', label: 'Неделя' },
  { value: 'month', label: 'Месяц' },
  { value: 'year', label: 'Год' },
]

export const StatsPage = () => {
  const [period, setPeriod] = useState<Period>('week')
  const data = useLiveQuery(() => getStatsData(period), [period])

  const maxIndex = useMemo(() => {
    if (!data) return 0
    let best = 0
    data.bars.forEach((point, index) => {
      if (point.value > data.bars[best].value) best = index
    })
    return best
  }, [data])

  const countTile = data?.tiles[0]

  return (
    <div className="screen-glow flex h-full min-h-0 flex-col">
      <PageHeader
        eyebrow="Статистика"
        title="Прогресс"
        action={
          <IconButton
            label="Выбрать дату"
            variant="secondary"
            size="icon"
          >
            <CalendarDays size={18} />
          </IconButton>
        }
      >
        <SegmentedControl
          options={PERIOD_OPTIONS}
          value={period}
          onChange={setPeriod}
        />
      </PageHeader>

      <div className="scroll-y min-h-0 flex-1">
        {!data ? (
          <Card className="mx-4 mt-2 flex-row items-center justify-center gap-2 py-8">
            <LoaderCircle size={18} className="animate-spin text-primary" />
            <span className="text-[12px] text-subtle">
              Считаем статистику…
            </span>
          </Card>
        ) : (
          <div className="flex flex-col gap-2.5 px-4 pt-1 pb-6">
            <div className="grid grid-cols-3 gap-1.75">
              {data.tiles.map((tile) => (
                <StatTile
                  key={tile.id}
                  label={tile.label}
                  value={tile.value}
                  unit={tile.unit}
                  delta={tile.delta}
                  trend={tile.trend}
                />
              ))}
            </div>

            <Card className="gap-3">
              <SectionHead
                title={data.barTitle}
                subtitle="Количество тренировок"
                action={
                  countTile ? (
                    <Badge variant="accent">{countTile.value}</Badge>
                  ) : null
                }
              />
              <BarChart
                data={data.bars}
                height={148}
                highlight={maxIndex}
                format={(value) => String(Math.round(value))}
              />
              <p className="-mt-0.5 text-center text-[10px] text-subtle">
                {data.barsCaption}
              </p>
            </Card>

            <ExerciseProgressCard />

            <WorkoutCalendar />
          </div>
        )}
      </div>
    </div>
  )
}
