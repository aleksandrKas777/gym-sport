import type { ChartOptions } from '@/lib/chartjs'

export const CHART_PRIMARY = '#d7ff3e'
export const CHART_MUTED = '#9aa1ac'
export const CHART_GRID = 'rgba(255,255,255,0.06)'
export const CHART_BORDER = 'rgba(255,255,255,0.1)'
export const CHART_CARD = '#14161a'

export const chartFont = {
  family:
    'ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
}

export const baseChartOptions = (): ChartOptions => ({
  responsive: true,
  maintainAspectRatio: false,
  animation: {
    duration: 250,
  },
  plugins: {
    legend: {
      display: false,
    },
    tooltip: {
      backgroundColor: CHART_CARD,
      borderColor: '#262a31',
      borderWidth: 1,
      cornerRadius: 8,
      padding: 8,
      titleColor: '#f5f7fa',
      bodyColor: CHART_MUTED,
      displayColors: false,
      titleFont: { ...chartFont, size: 11, weight: 600 },
      bodyFont: { ...chartFont, size: 12 },
    },
  },
})
