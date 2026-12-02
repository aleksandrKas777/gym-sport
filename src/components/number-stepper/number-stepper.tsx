import { useState } from 'react'
import { Minus, Plus } from 'lucide-react'
import { IconButton } from '@/components/icon-button'
import { cn } from '@/lib/utils'

export type NumberStepperProps = {
  value: number
  onChange: (value: number) => void
  step?: number
  min?: number
  max?: number
  unit?: string
  size?: 'sm' | 'md'
  format?: (value: number) => string
  label?: string
  allowNegative?: boolean
  className?: string
}

const round = (value: number): number => {
  return Math.round(value * 100) / 100
};

const parseDraft = (draft: string): number | null => {
  const normalized = draft.replace(',', '.').replace(/\s+/g, '')
  if (normalized === '' || normalized === '-') return null
  const parsed = Number(normalized)
  return Number.isFinite(parsed) ? parsed : null
}

export const NumberStepper = ({
  value,
  onChange,
  step = 1,
  min = 0,
  max = 999,
  unit,
  size = 'md',
  format,
  label,
  allowNegative = false,
  className,
}: NumberStepperProps) => {
  const display = format ? format(value) : String(value)
  const [draft, setDraft] = useState<string | null>(null)
  const inputValue = draft ?? display

  const commit = (next: number) => {
    const clamped = Math.min(max, Math.max(min, round(next)))
    if (clamped !== value) onChange(clamped)
  }

  const commitDraft = () => {
    if (draft === null) return
    const parsed = parseDraft(draft)
    if (parsed === null || (!allowNegative && parsed < 0)) {
      setDraft(null)
      return
    }
    commit(parsed)
    setDraft(null)
  }

  return (
    <div
      role="group"
      aria-label={label}
      className={cn(
        'grid h-12 items-center overflow-hidden rounded-[12px] border border-border bg-secondary focus-within:border-ring/40',
        size === 'sm'
          ? 'grid-cols-[30px_minmax(0,1fr)_30px]'
          : 'h-12 grid-cols-[38px_minmax(0,1fr)_38px]',
        className,
      )}
    >
      <IconButton
        type="button"
        label={`Уменьшить${label ? `: ${label}` : ''}`}
        variant="ghost"
        size="icon-xs"
        disabled={value <= min}
        onClick={() => commit(value - step)}
        className="h-full w-full rounded-none text-subtle hover:bg-white/6 hover:text-foreground"
      >
        <Minus strokeWidth={2.5} />
      </IconButton>
      <label className="flex min-w-0 items-baseline justify-center gap-0.5">
        <input
          type="text"
          inputMode={allowNegative ? 'text' : 'decimal'}
          enterKeyHint="done"
          value={inputValue}
          aria-label={label}
          onChange={(event) => setDraft(event.target.value)}
          onFocus={() => setDraft(String(value))}
          onBlur={commitDraft}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.currentTarget.blur()
            }
          }}
          className="tabular w-full min-w-0 bg-transparent text-center text-[16px] font-semibold outline-none placeholder:text-subtle"
          placeholder="0"
        />
        {unit ? (
          <span className="shrink-0 text-[11px] font-medium text-subtle">
            {unit}
          </span>
        ) : null}
      </label>
      <IconButton
        type="button"
        label={`Увеличить${label ? `: ${label}` : ''}`}
        variant="ghost"
        size="icon-xs"
        disabled={value >= max}
        onClick={() => commit(value + step)}
        className="h-full w-full rounded-none text-subtle hover:bg-white/6 hover:text-foreground"
      >
        <Plus strokeWidth={2.5} />
      </IconButton>
    </div>
  )
};
