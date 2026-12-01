import {
  ArcElement,
  BarController,
  BarElement,
  CategoryScale,
  Chart,
  DoughnutController,
  Filler,
  Legend,
  LineController,
  LineElement,
  LinearScale,
  PointElement,
  Tooltip,
} from 'chart.js'
import type { ChartType, Plugin } from 'chart.js'
import { MatrixController, MatrixElement } from 'chartjs-chart-matrix'
import zoomPlugin from 'chartjs-plugin-zoom'

export type GymChartLabel = {
  datasetIndex: number
  index: number
  text: string
  color?: string
  offsetY?: number
  align?: CanvasTextAlign
}

declare module 'chart.js' {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  interface PluginOptionsByType<TType extends ChartType> {
    gymLabels?: {
      labels: GymChartLabel[]
    }
  }
}

const gymLabelsPlugin: Plugin = {
  id: 'gymLabels',
  afterDatasetsDraw: (chart) => {
    const labels = chart.options.plugins?.gymLabels?.labels as
      | GymChartLabel[]
      | undefined
    if (!labels || labels.length === 0) return

    const { ctx } = chart
    for (const label of labels) {
      const element = chart.getDatasetMeta(label.datasetIndex).data[label.index]
      if (!element || element.x === undefined || element.y === undefined) {
        continue
      }
      const text = String(label.text)
      const align = label.align ?? 'center'
      const area = chart.chartArea
      let x = element.x

      ctx.save()
      ctx.font = '700 10.5px ui-sans-serif, system-ui, sans-serif'
      ctx.fillStyle = label.color ?? '#d7ff3e'
      ctx.textAlign = align

      if (area && align === 'center') {
        const halfWidth = ctx.measureText(text).width / 2
        x = Math.min(
          Math.max(x, area.left + halfWidth + 2),
          area.right - halfWidth - 2,
        )
      }

      ctx.fillText(text, x, element.y + (label.offsetY ?? -8))
      ctx.restore()
    }
  },
}

Chart.register(
  LineController,
  BarController,
  DoughnutController,
  MatrixController,
  PointElement,
  LineElement,
  BarElement,
  ArcElement,
  MatrixElement,
  CategoryScale,
  LinearScale,
  Tooltip,
  Legend,
  Filler,
  zoomPlugin,
  gymLabelsPlugin,
)

export { Chart }

export type {
  ChartConfiguration,
  ChartData,
  ChartOptions,
  ChartType,
  Plugin,
  ScriptableContext,
  TooltipItem,
} from 'chart.js'
