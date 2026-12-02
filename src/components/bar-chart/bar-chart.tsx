import { useMemo } from 'react'
import type { ChartData, ChartOptions, TooltipItem } from '@/lib/chartjs'
import type { ChartPoint } from '@/types'
import {
  Chart,
  CHART_MUTED,
  CHART_PRIMARY,
  chartFont,
} from '@/components/chart'
import { cn } from '@/lib/utils'

export type BarChartProps = {
  data: ChartPoint[]
  height?: number
  format?: (value: number) => string
  /** null — все столбцы одного цвета без выделения. */
  highlight?: number | null
  /** Подписать значением каждый столбец. */
  labelValues?: boolean
  className?: string
}

export const BarChart = ({
  data,
  height = 150,
  format,
  highlight,
  labelValues = false,
  className,
}: BarChartProps) => {
  const uniform = highlight === null
  const activeIndex = uniform ? -1 : (highlight ?? data.length - 1)
  const activeValue = uniform ? 0 : (data[activeIndex]?.value ?? 0)
  const maxValue = Math.max(...data.map((point) => point.value), 0.0001)

  const chartData = useMemo<ChartData<'bar'>>(
    () => ({
      labels: data.map((point) => point.label),
      datasets: [
        {
          data: data.map((point) => point.value),
          backgroundColor: data.map((point, index) =>
            point.value > 0 && (uniform || index === activeIndex)
              ? CHART_PRIMARY
              : '#262a31',
          ),
          hoverBackgroundColor: data.map((point, index) =>
            point.value > 0 && (uniform || index === activeIndex)
              ? CHART_PRIMARY
              : '#30343c',
          ),
          borderRadius: 6,
          borderSkipped: false,
          minBarLength: 3,
          maxBarThickness: 26,
          barPercentage: 0.72,
          categoryPercentage: 0.85,
        },
      ],
    }),
    [data, activeIndex, uniform],
  )

  const options = useMemo<ChartOptions<'bar'>>(
    () => ({
      responsive: true,
      maintainAspectRatio: false,
      animation: { duration: 250 },
      layout: { padding: { top: 22, right: 0, left: 0, bottom: 0 } },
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
            label: (context: TooltipItem<'bar'>) => {
              const value = Number(context.parsed.y)
              return format ? format(value) : String(value)
            },
          },
        },
        gymLabels: {
          labels: labelValues
            ? data.flatMap((point, index) =>
                point.value > 0
                  ? [
                      {
                        datasetIndex: 0,
                        index,
                        text: format
                          ? format(point.value)
                          : String(point.value),
                        color: CHART_MUTED,
                        offsetY: -8,
                        align: 'center' as const,
                      },
                    ]
                  : [],
              )
            : activeValue > 0
              ? [
                  {
                    datasetIndex: 0,
                    index: activeIndex,
                    text: format
                      ? format(activeValue)
                      : String(activeValue),
                    color: CHART_PRIMARY,
                    offsetY: -8,
                    align: 'center' as const,
                  },
                ]
              : [],
        },
      },
      scales: {
        x: {
          grid: { display: false },
          border: { display: false },
          ticks: {
            color: CHART_MUTED,
            font: { family: chartFont.family, size: 11 },
            maxRotation: 0,
            autoSkip: true,
            maxTicksLimit: 12,
          },
        },
        y: {
          display: false,
          beginAtZero: true,
          suggestedMax: maxValue * 1.15,
        },
      },
    }),
    [format, maxValue, activeIndex, activeValue, data, labelValues],
  )

  return (
    <Chart
      type="bar"
      data={chartData}
      options={options}
      height={height}
      className={cn(className)}
    />
  )
}
