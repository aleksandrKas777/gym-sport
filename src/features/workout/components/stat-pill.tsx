import type { ReactNode } from 'react'

export type StatPillProps = {
  icon: ReactNode
  value: string
  label: string
}

export const StatPill = ({ icon, value, label }: StatPillProps) => {
  return (
    <div className="flex min-w-0 items-center gap-1.75 rounded-[11px] border border-border bg-card/85 px-2.25 py-1.75">
      <span className="grid shrink-0 place-items-center text-primary">
        {icon}
      </span>
      <span className="flex min-w-0 flex-col">
        <strong className="tabular truncate text-[12.5px] leading-tight font-bold">
          {value}
        </strong>
        <span className="text-[8.5px] font-medium tracking-[0.06em] text-subtle uppercase">
          {label}
        </span>
      </span>
    </div>
  )
}
