import { useEffect, useRef, useState } from 'react'
import type {
  Chart as ChartInstance,
  ChartConfiguration,
  ChartType,
} from 'chart.js'
import { cn } from '@/lib/utils'

export type ChartProps = {
  type: ChartType
  data: ChartConfiguration['data']
  options: ChartConfiguration['options']
  height?: number
  className?: string
  onReady?: (chart: ChartInstance) => void
}

export const Chart = ({
  type,
  data,
  options,
  height = 150,
  className,
  onReady,
}: ChartProps) => {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const instanceRef = useRef<ChartInstance | null>(null)
  const observerRef = useRef<ResizeObserver | null>(null)
  const onReadyRef = useRef(onReady)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    onReadyRef.current = onReady
  }, [onReady])

  useEffect(() => {
    let active = true

    void import('@/lib/chartjs').then((module) => {
      if (!active || !canvasRef.current) return

      const chart = new module.Chart(canvasRef.current, {
        type,
        data,
        options,
      })
      instanceRef.current = chart
      setReady(true)
      onReadyRef.current?.(chart)

      const parent = canvasRef.current.parentElement
      const observer = new ResizeObserver(() => {
        chart.resize()
      })
      if (parent) observer.observe(parent)
      observerRef.current = observer
    })

    return () => {
      active = false
      observerRef.current?.disconnect()
      observerRef.current = null
      instanceRef.current?.destroy()
      instanceRef.current = null
    }
    // Chart type не меняется в рамках одного компонента.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    const chart = instanceRef.current
    if (!chart || !ready) return
    chart.data = data
    chart.options = options ?? {}
    chart.update('none')
  }, [data, options, ready])

  return (
    <div
      className={cn('relative w-full', className)}
      style={{ height }}
    >
      <canvas ref={canvasRef} />
    </div>
  )
}
