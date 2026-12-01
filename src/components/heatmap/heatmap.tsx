import { useMemo } from 'react'
import type {
  ChartData,
  ChartOptions,
  ScriptableContext,
  TooltipItem,
} from '@/lib/chartjs'
import { Chart, chartFont } from '@/components/chart'
import { cn } from '@/lib/utils'

export type HeatmapProps = {
  weeks: number[][]
  className?: string
}

const LEVELS = [
  'rgba(255,255,255,0.05)',
  'rgba(215,255,62,0.22)',
  'rgba(215,255,62,0.5)',
  '#d7ff3e',
] as const

const WEEKDAYS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс']

type MatrixPoint = {
  x: string
  y: string
  v: number
}

export const Heatmap = ({ weeks, className }: HeatmapProps) => {
  const points = useMemo<MatrixPoint[]>(
    () =>
      weeks.flatMap((week, weekIndex) =>
        week.map((level, dayIndex) => ({
          x: String(weekIndex + 1),
          y: WEEKDAYS[dayIndex] ?? String(dayIndex),
          v: level,
        })),
      ),
    [weeks],
  )

  const chartData = useMemo<ChartData<'matrix', MatrixPoint[]>>(
    () => ({
      datasets: [
        {
          data: points,
          backgroundColor: (context: ScriptableContext<'matrix'>) => {
            const point = context.raw as MatrixPoint | undefined
            return LEVELS[Math.min(3, Math.max(0, point?.v ?? 0))]
          },
          width: (context: ScriptableContext<'matrix'>) => {
            const area = context.chart.chartArea
            return area ? Math.max(2, area.width / 12 - 3) : 0
          },
          height: (context: ScriptableContext<'matrix'>) => {
            const area = context.chart.chartArea
            return area ? Math.max(2, area.height / 7 - 3) : 0
          },
          borderRadius: 4,
          borderWidth: 0,
        },
      ],
    }),
    [points],
  )

  const options = useMemo<ChartOptions<'matrix'>>(
    () => ({
      responsive: true,
      maintainAspectRatio: false,
      animation: { duration: 180 },
      layout: { padding: 0 },
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: '#14161a',
          borderColor: '#262a31',
          borderWidth: 1,
          cornerRadius: 8,
          padding: 8,
          titleColor: '#f5f7fa',
          bodyColor: '#9aa1ac',
          displayColors: false,
          titleFont: { family: chartFont.family, size: 10, weight: 600 },
          bodyFont: { family: chartFont.family, size: 11 },
          callbacks: {
            title: (items: TooltipItem<'matrix'>[]) => {
              const point = items[0]?.raw as MatrixPoint | undefined
              return point
                ? `${point.x} нед. · ${point.y}`
                : ''
            },
            label: (item: TooltipItem<'matrix'>) => {
              const point = item.raw as MatrixPoint | undefined
              return `${String(point?.v ?? 0)} тренировок`
            },
          },
        },
      },
      scales: {
        x: {
          type: 'category',
          labels: weeks.map((_, index) => String(index + 1)),
          offset: true,
          grid: { display: false },
          border: { display: false },
          ticks: { display: false },
        },
        y: {
          type: 'category',
          labels: WEEKDAYS,
          offset: true,
          grid: { display: false },
          border: { display: false },
          ticks: { display: false },
        },
      },
    }),
    [weeks],
  )

  return (
    <div className={cn('flex flex-col items-center gap-2.5', className)}>
      <Chart
        type="matrix"
        data={chartData}
        options={options}
        height={148}
      />
      <div className="flex items-center gap-1 text-[9.5px] text-subtle">
        <span className="mr-0.75">Меньше</span>
        {LEVELS.map((level) => (
          <span
            key={level}
            className="block size-2.75 rounded-[3px]"
            style={{ background: level }}
          />
        ))}
        <span className="ml-0.75">Больше</span>
      </div>
    </div>
  )
}
