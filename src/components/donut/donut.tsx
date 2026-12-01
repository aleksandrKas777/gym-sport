import { useMemo } from 'react'
import type { ChartData, ChartOptions, TooltipItem } from '@/lib/chartjs'
import type { MuscleSlice } from '@/types'
import { Chart, CHART_CARD, chartFont } from '@/components/chart'
import { cn } from '@/lib/utils'
import type { CSSProperties } from 'react'

export type DonutProps = {
  segments: MuscleSlice[]
  size?: number
  thickness?: number
  centerValue?: string
  centerLabel?: string
  className?: string
}

export const Donut = ({
  segments,
  size = 116,
  thickness = 14,
  centerValue,
  centerLabel,
  className,
}: DonutProps) => {
  const outerRadius = size / 2
  const innerRadius = outerRadius - thickness
  const cutout = `${Math.max(0, (innerRadius / outerRadius) * 100)}%`

  const chartData = useMemo<ChartData<'doughnut'>>(
    () => ({
      labels: segments.map((segment) => segment.label),
      datasets: [
        {
          data: segments.map((segment) => segment.value),
          backgroundColor: segments.map((segment) => segment.color),
          borderColor: CHART_CARD,
          borderWidth: 2,
          hoverOffset: 0,
        },
      ],
    }),
    [segments],
  )

  const options = useMemo<ChartOptions<'doughnut'>>(
    () => ({
      responsive: true,
      maintainAspectRatio: false,
      animation: { duration: 250 },
      cutout,
      rotation: -90,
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
            label: (context: TooltipItem<'doughnut'>) =>
              `${String(context.label)}: ${context.parsed}%`,
          },
        },
      },
    }),
    [cutout],
  )

  return (
    <div
      className={cn('relative grid shrink-0 place-items-center', className)}
      style={{ width: size, height: size } as CSSProperties}
    >
      <span
        className="pointer-events-none absolute rounded-full"
        style={{
          inset: 0,
          border: `${thickness}px solid rgba(255,255,255,0.06)`,
        }}
      />
      <Chart
        type="doughnut"
        data={chartData}
        options={options}
        height={size}
        className="absolute inset-0"
      />
      {centerValue ? (
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-0.25">
          <strong className="tabular text-xl font-bold tracking-[-0.02em]">
            {centerValue}
          </strong>
          {centerLabel ? (
            <span className="text-[9.5px] tracking-[0.08em] text-subtle uppercase">
              {centerLabel}
            </span>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}
