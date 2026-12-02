import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { LoaderCircle } from 'lucide-react'
import {
  BarChart,
  Card,
  Chip,
  PageHeader,
  SectionHead,
} from '@/components'
import { getStatsData, listWorkoutYears } from '@/lib/db/stats'
import { currentPlainDate } from '@/lib/datetime'
import { ExerciseProgressCard } from './exercise-progress-card'
import { WorkoutCalendar } from './workout-calendar'

export const StatsPage = () => {
  const years = useLiveQuery(
    () => listWorkoutYears(),
    [],
    [] as number[],
  )
  const [selectedYear, setSelectedYear] = useState<number | null>(null)
  const activeYear =
    selectedYear !== null && years.includes(selectedYear)
      ? selectedYear
      : (years[0] ?? currentPlainDate().year)
  const data = useLiveQuery(
    () => getStatsData(activeYear),
    [activeYear],
  )

  return (
    <div className="screen-glow flex h-full min-h-0 flex-col">
      <PageHeader title="Прогресс" />

      <div className="scroll-y min-h-0 flex-1">
        {!data ? (
          <Card className="mx-4 mt-2 flex-row items-center justify-center gap-2 py-8">
            <LoaderCircle size={18} className="animate-spin text-primary" />
            <span className="text-[13.5px] text-subtle">
              Считаем статистику…
            </span>
          </Card>
        ) : (
          <div className="flex flex-col gap-2.5 px-4 pt-1 pb-6">
            <Card className="gap-3">
              <SectionHead
                title={data.barTitle}
                subtitle="Количество тренировок"
              />

              {years.length === 1 ? (
                <span className="text-[13.5px] font-semibold text-muted-foreground">
                  Год: {years[0]}
                </span>
              ) : years.length > 1 ? (
                <div className="flex flex-wrap items-center gap-1.5">
                  {years.map((year) => (
                    <Chip
                      key={year}
                      selected={year === activeYear}
                      onClick={() => setSelectedYear(year)}
                    >
                      {year}
                    </Chip>
                  ))}
                </div>
              ) : null}

              {data.hasData ? (
                <BarChart
                  data={data.bars}
                  height={148}
                  highlight={null}
                  labelValues
                  format={(value) => String(Math.round(value))}
                />
              ) : (
                <p className="py-4 text-center text-[12.5px] text-subtle">
                  За этот год тренировок не было.
                </p>
              )}

              {data.hasData ? (
                <p className="-mt-0.5 text-center text-[11.5px] text-subtle">
                  {data.barsCaption}
                </p>
              ) : null}
            </Card>

            <ExerciseProgressCard />

            <WorkoutCalendar />
          </div>
        )}
      </div>
    </div>
  )
}
