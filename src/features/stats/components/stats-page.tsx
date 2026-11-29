import { useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { CalendarDays, LoaderCircle } from 'lucide-react'
import {
  Badge,
  BarChart,
  Card,
  Donut,
  Heatmap,
  IconButton,
  LineChart,
  PageHeader,
  SectionHead,
  SegmentedControl,
  StatTile,
} from '@/components'
import { getStatsData } from '@/lib/db/stats'
import { formatWeight } from '@/lib/format'
import type { Period } from '@/types'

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

  const volumeTile = data?.tiles[1]
  const benchDelta = data?.benchDelta ?? 0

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
                subtitle="Общий объём, тонны"
                action={
                  volumeTile ? (
                    <Badge variant="accent">
                      {volumeTile.value} {volumeTile.unit}
                    </Badge>
                  ) : null
                }
              />
              <BarChart
                data={data.bars}
                height={148}
                highlight={maxIndex}
                format={(value) =>
                  data.dense
                    ? `${Math.round(value)} т`
                    : `${value.toFixed(1).replace('.', ',')} т`
                }
              />
              <p className="-mt-0.5 text-center text-[10px] text-subtle">
                {data.barsCaption}
              </p>
            </Card>

            <Card className="gap-3">
              <SectionHead
                title="Жим лёжа"
                subtitle="Рабочий вес, кг"
                action={
                  data.bench.length > 1 ? (
                    <Badge
                      variant={benchDelta >= 0 ? 'success' : 'danger'}
                    >
                      {benchDelta > 0 ? '+' : ''}
                      {formatWeight(benchDelta)} кг
                    </Badge>
                  ) : null
                }
              />
              {data.bench.length > 1 ? (
                <LineChart
                  data={data.bench}
                  height={140}
                  format={(value) =>
                    `${String(value).replace('.', ',')} кг`
                  }
                />
              ) : (
                <p className="py-4 text-center text-[11px] text-subtle">
                  Добавь минимум две тренировки с жимом лёжа, чтобы увидеть
                  прогресс.
                </p>
              )}
              <div className="grid grid-cols-2 gap-2.5 border-t border-border pt-2.75">
                <div className="flex flex-col gap-0.5">
                  <span className="text-[9px] font-semibold tracking-[0.07em] text-subtle uppercase">
                    Лучший подход
                  </span>
                  <span className="tabular text-[12.5px] font-semibold">
                    {data.benchBest}
                  </span>
                </div>
                <div className="flex flex-col gap-0.5 border-l border-border pl-3">
                  <span className="text-[9px] font-semibold tracking-[0.07em] text-subtle uppercase">
                    Расчётный 1ПМ
                  </span>
                  <span className="tabular text-[12.5px] font-semibold">
                    {data.bench1RM}
                  </span>
                </div>
              </div>
            </Card>

            <Card className="gap-3">
              <SectionHead
                title="Группы мышц"
                subtitle="Распределение объёма"
                action={<Badge>за период</Badge>}
              />
              {data.muscleSplit.length > 0 ? (
                <div className="flex items-center gap-4.5 pl-0.5">
                  <Donut
                    segments={data.muscleSplit}
                    size={116}
                    thickness={14}
                    centerValue={data.muscleCenter}
                    centerLabel={
                      data.muscleSplit[0]?.label.toLowerCase() ?? ''
                    }
                  />
                  <div className="flex min-w-0 flex-1 flex-col gap-1.75">
                    {data.muscleSplit.map((slice) => (
                      <div
                        key={slice.label}
                        className="flex items-center gap-2 text-[11.5px]"
                      >
                        <span
                          className="size-2 shrink-0 rounded-[3px]"
                          style={{ background: slice.color }}
                        />
                        <span className="text-muted-foreground">
                          {slice.label}
                        </span>
                        <span className="tabular ml-auto font-semibold">
                          {slice.value}%
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <p className="py-4 text-center text-[11px] text-subtle">
                  Отметь выполненные подходы, чтобы увидеть распределение.
                </p>
              )}
            </Card>

            <Card className="gap-3">
              <SectionHead
                title="Регулярность"
                subtitle="Тренировки за 12 недель"
              />
              <Heatmap weeks={data.heatmap} />
            </Card>
          </div>
        )}
      </div>
    </div>
  )
}
