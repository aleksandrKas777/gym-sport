import { useEffect, useMemo, useRef, useState } from 'react'
import type { Chart as ChartInstance } from 'chart.js'
import { Minus, Plus, RotateCcw } from 'lucide-react'
import {
  Badge,
  Button,
  Card,
  Chip,
  IconButton,
  SectionHead,
} from '@/components'
import { Chart, CHART_MUTED, chartFont } from '@/components/chart'
import type { ChartData, ChartOptions, TooltipItem } from '@/lib/chartjs'
import { formatClock, formatWeight } from '@/lib/format'
import type { ExercisePerformanceHistory } from '@/types'

type Range = 12 | 30 | 'all'

const RANGE_OPTIONS: Array<{ value: Range; label: string }> = [
  { value: 12, label: '12' },
  { value: 30, label: '30' },
  { value: 'all', label: 'Всё' },
]

export type ExerciseHistoryChartProps = {
  history: ExercisePerformanceHistory
}

export const ExerciseHistoryChart = ({
  history,
}: ExerciseHistoryChartProps) => {
  const [range, setRange] = useState<Range>(12)
  const chartRef = useRef<ChartInstance | null>(null)

  const points = useMemo(() => {
    if (range === 'all') return history.points
    return history.points.slice(-range)
  }, [history.points, range])

  const isWeight = history.metric === 'weight'
  const isDuration = history.metric === 'duration'
  const title = isWeight
    ? 'Вес по датам'
    : isDuration
      ? 'Длительность по датам'
      : 'Повторения по датам'
  const formatValue = (value: number): string =>
    isWeight
      ? `${formatWeight(value)} кг`
      : isDuration
        ? formatClock(value)
        : `${value} повт.`

  const chartData = useMemo<ChartData<'line'>>(
    () => ({
      labels: points.map((point) => point.label),
      datasets: [
        {
          data: points.map((point) => point.value),
          borderColor: '#d7ff3e',
          borderWidth: 2,
          fill: true,
          tension: 0.32,
          spanGaps: true,
          pointRadius: points.length > 30 ? 0 : 3,
          pointHoverRadius: 5,
          pointBackgroundColor: '#d7ff3e',
          pointBorderColor: '#14161a',
          pointBorderWidth: 2,
          backgroundColor: 'rgba(215,255,62,0.10)',
        },
      ],
    }),
    [points],
  )

  const options = useMemo<ChartOptions<'line'>>(
    () => ({
      responsive: true,
      maintainAspectRatio: false,
      animation: { duration: 200 },
      interaction: { mode: 'index', intersect: false },
      layout: { padding: { top: 12, right: 4, left: 0, bottom: 0 } },
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: '#14161a',
          borderColor: '#262a31',
          borderWidth: 1,
          cornerRadius: 8,
          padding: 8,
          titleColor: '#f5f7fa',
          bodyColor: CHART_MUTED,
          displayColors: false,
          titleFont: { family: chartFont.family, size: 11, weight: 600 },
          bodyFont: { family: chartFont.family, size: 12 },
          callbacks: {
            label: (context: TooltipItem<'line'>) =>
              formatValue(Number(context.parsed.y)),
          },
        },
        zoom: {
          pan: { enabled: true, mode: 'x' },
          zoom: {
            wheel: { enabled: true },
            pinch: { enabled: true },
            drag: { enabled: true },
            mode: 'x',
          },
        },
      },
      scales: {
        x: {
          grid: { display: false },
          border: { display: false },
          ticks: {
            color: CHART_MUTED,
            font: { family: chartFont.family, size: 10.5 },
            maxRotation: 0,
            autoSkip: true,
            maxTicksLimit: 8,
          },
        },
        y: {
          grid: { color: 'rgba(255,255,255,0.06)' },
          border: { display: false },
          ticks: {
            color: CHART_MUTED,
            font: { family: chartFont.family, size: 10.5 },
            maxTicksLimit: 4,
            callback: (value) => formatValue(Number(value)),
          },
        },
      },
    }),
    // formatValue зависит от metric.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [isWeight],
  )

  useEffect(() => {
    chartRef.current?.resetZoom()
  }, [range])

  const zoomBy = (factor: number) => {
    chartRef.current?.zoom(factor)
  }

  return (
    <Card className="gap-3">
      <SectionHead
        title={title}
        subtitle="Лучший результат за тренировку"
        action={
          <Badge variant="outline">
            {points.length} трен.
          </Badge>
        }
      />

      {points.length < 2 ? (
        <p className="py-4 text-center text-[12.5px] text-subtle">
          {points.length === 0
            ? 'Пока нет данных для графика.'
            : 'Нужно минимум две тренировки.'}
        </p>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-1.5">
            {RANGE_OPTIONS.map((option) => (
              <Chip
                key={option.label}
                selected={range === option.value}
                onClick={() => setRange(option.value)}
              >
                {option.label}
              </Chip>
            ))}
            <span className="ml-auto text-[11px] text-subtle">
              щипок / свайп
            </span>
          </div>

          <Chart
            type="line"
            data={chartData}
            options={options}
            height={148}
            onReady={(chart) => {
              chartRef.current = chart
            }}
          />

          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <IconButton
                label="Уменьшить масштаб графика"
                variant="secondary"
                size="icon-sm"
                onClick={() => zoomBy(0.8)}
              >
                <Minus size={14} />
              </IconButton>
              <IconButton
                label="Увеличить масштаб графика"
                variant="secondary"
                size="icon-sm"
                onClick={() => zoomBy(1.25)}
              >
                <Plus size={14} />
              </IconButton>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => chartRef.current?.resetZoom()}
            >
              <RotateCcw size={13} />
              Сброс
            </Button>
          </div>
        </>
      )}
    </Card>
  )
}
