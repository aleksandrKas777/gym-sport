import { useMemo } from 'react'
import type {
  ChartData,
  ChartOptions,
  ScriptableContext,
  TooltipItem,
} from '@/lib/chartjs'
import type { ChartPoint } from '@/types'
import {
  Chart,
  CHART_GRID,
  CHART_MUTED,
  CHART_PRIMARY,
  CHART_CARD,
  chartFont,
} from '@/components/chart'
import { cn } from '@/lib/utils'

export type LineChartProps = {
  data: ChartPoint[]
  height?: number
  format?: (value: number) => string
  className?: string
}

export const LineChart = ({
  data,
  height = 140,
  format,
  className,
}: LineChartProps) => {
  const lastValue = data[data.length - 1]?.value ?? 0

  const chartData = useMemo<ChartData<'line'>>(
    () => ({
      labels: data.map((point) => point.label),
      datasets: [
        {
          data: data.map((point) => point.value),
          borderColor: CHART_PRIMARY,
          borderWidth: 2,
          fill: true,
          tension: 0.35,
          spanGaps: true,
          pointRadius: data.length > 14 ? 0 : 2.5,
          pointHoverRadius: 4.5,
          pointBackgroundColor: CHART_PRIMARY,
          pointBorderColor: CHART_CARD,
          pointBorderWidth: 2,
          backgroundColor: (context: ScriptableContext<'line'>) => {
            const { chart } = context
            const { ctx, chartArea } = chart
            if (!chartArea) return 'rgba(215,255,62,0.08)'
            const gradient = ctx.createLinearGradient(
              0,
              chartArea.top,
              0,
              chartArea.bottom,
            )
            gradient.addColorStop(0, 'rgba(215,255,62,0.26)')
            gradient.addColorStop(1, 'rgba(215,255,62,0)')
            return gradient
          },
        },
      ],
    }),
    [data],
  )

  const options = useMemo<ChartOptions<'line'>>(
    () => ({
      responsive: true,
      maintainAspectRatio: false,
      animation: { duration: 250 },
      layout: { padding: { top: 18, right: 10, left: 10, bottom: 0 } },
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
          titleFont: { family: chartFont.family, size: 10, weight: 600 },
          bodyFont: { family: chartFont.family, size: 11 },
          callbacks: {
            label: (context: TooltipItem<'line'>) => {
              const value = Number(context.parsed.y)
              return format ? format(value) : String(value)
            },
          },
        },
        gymLabels: {
          labels: [
            {
              datasetIndex: 0,
              index: data.length - 1,
              text: format ? format(lastValue) : String(lastValue),
              color: CHART_PRIMARY,
              offsetY: -11,
              align: 'right',
            },
          ],
        },
      },
      scales: {
        x: {
          grid: { display: false },
          border: { display: false },
          ticks: {
            color: CHART_MUTED,
            font: { family: chartFont.family, size: 9.5 },
            maxRotation: 0,
            autoSkip: true,
            maxTicksLimit: 6,
          },
        },
        y: {
          display: false,
          grace: '12%',
          grid: {
            color: CHART_GRID,
            borderDash: [3, 4],
          },
          border: { display: false },
        },
      },
    }),
    [format, lastValue, data.length],
  )

  if (data.length < 2) return null

  return (
    <Chart
      type="line"
      data={chartData}
      options={options}
      height={height}
      className={cn(className)}
    />
  )
}
