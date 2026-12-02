import { useState } from 'react'
import { Link, Outlet, useRouterState } from '@tanstack/react-router'
import {
  BatteryFull,
  Settings,
  Signal,
  Wifi,
} from 'lucide-react'
import { PwaUpdate } from '@/app/pwa-update'
import { SyncStatus } from '@/app/sync-status'
import { BottomNav } from '@/components/bottom-nav'
import { Toaster } from '@/components/sonner'
import { useSyncTriggers } from '@/hooks/use-sync-triggers'
import { OverlayContainerContext } from '@/lib/overlay-container'
import { cn } from '@/lib/utils'

const SCREENS = [
  {
    to: '/design',
    num: '00',
    title: 'UI-кит',
    desc: 'Токены, компоненты, состояния',
  },
  {
    to: '/workout',
    num: '01',
    title: 'Тренировка',
    desc: 'Активная сессия, подходы, отдых',
  },
  {
    to: '/history',
    num: '02',
    title: 'История',
    desc: 'Завершённые тренировки и удаление',
  },
  {
    to: '/exercises',
    num: '03',
    title: 'Библиотека',
    desc: 'Поиск и фильтры упражнений',
  },
  {
    to: '/stats',
    num: '04',
    title: 'Статистика',
    desc: 'Метрики, графики, регулярность',
  },
]

const META = [
  { label: 'Формат', value: 'Mobile-first · 390×844' },
  { label: 'Роутер', value: 'TanStack Router' },
  { label: 'UI', value: 'shadcn · Base UI' },
  { label: 'Стили', value: 'Tailwind CSS v4' },
]

const normalize = (pathname: string) => {
  return pathname.replace(/\/$/, '') || '/'
};

export const AppShell = () => {
  const [overlayElement, setOverlayElement] = useState<HTMLDivElement | null>(
    null,
  )
  const pathname = useRouterState({
    select: (state) => normalize(state.location.pathname),
  })
  const isOnboarding = pathname.endsWith('/onboarding')

  useSyncTriggers(!isOnboarding)

  if (isOnboarding) {
    return (
      <div className="min-h-svh bg-background">
        <Outlet />
        <Toaster position="top-center" offset={24} />
        <PwaUpdate />
      </div>
    )
  }

  return (
    <div className="app-canvas flex h-svh items-center justify-center gap-[clamp(32px,6vw,88px)] p-10 max-lg:flex-col max-lg:gap-0 max-lg:p-0">
      <aside className="hidden w-[296px] shrink-0 flex-col lg:flex">
        <div className="mb-5 flex items-center gap-3">
          <span className="grid size-11.5 place-items-center rounded-[14px] bg-primary text-xl font-extrabold tracking-[-0.04em] text-primary-foreground shadow-[0_6px_20px_rgba(215,255,62,0.16)]">
            G
          </span>
          <div className="flex flex-col gap-0.5">
            <span className="text-[20.5px] font-bold tracking-[0.16em]">
              GYM
            </span>
            <span className="text-[10.5px] font-medium tracking-[0.18em] text-subtle uppercase">
              дневник тренировок
            </span>
          </div>
        </div>

        <p className="mb-6.5 text-[14px] leading-relaxed text-muted-foreground">
          Офлайн-дневник для тренажёрного зала: тренировки, подходы и
          статистика. Данные хранятся в браузере и в Google Таблице.
        </p>

        <p className="mb-2.5 text-[11px] font-semibold tracking-[0.18em] text-subtle uppercase">
          Экраны
        </p>
        <nav className="flex flex-col gap-1">
          {SCREENS.map((screen) => {
            const active = pathname === screen.to
            return (
              <Link
                key={screen.to}
                to={screen.to}
                className={cn(
                  'flex items-start gap-3 rounded-[14px] border border-transparent px-3 py-2.75 text-muted-foreground transition-colors hover:border-border hover:bg-white/3 hover:text-foreground',
                  active && 'border-border bg-card text-foreground',
                )}
              >
                <span
                  className={cn(
                    'pt-0.5 font-mono text-[11.5px] text-subtle',
                    active && 'text-primary',
                  )}
                >
                  {screen.num}
                </span>
                <span className="flex min-w-0 flex-col gap-px">
                  <span className="text-[15px] font-semibold">
                    {screen.title}
                  </span>
                  <span className="text-[12px] text-subtle">
                    {screen.desc}
                  </span>
                </span>
              </Link>
            )
          })}
          <Link
            to="/settings"
            className={cn(
              'flex items-center gap-3 rounded-[14px] border border-transparent px-3 py-2.75 text-muted-foreground transition-colors hover:border-border hover:bg-white/3 hover:text-foreground',
              pathname === '/settings' && 'border-border bg-card text-foreground',
            )}
          >
            <Settings size={15} className="shrink-0" />
            <span className="text-[15px] font-semibold">Настройки</span>
          </Link>
        </nav>

        <dl className="mt-6.5 flex flex-col gap-2 border-t border-border pt-4.5">
          {META.map((item) => (
            <div
              key={item.label}
              className="flex items-center justify-between gap-3 text-[12px]"
            >
              <dt className="text-subtle">{item.label}</dt>
              <dd className="text-muted-foreground">{item.value}</dd>
            </div>
          ))}
          <div className="flex items-center justify-between gap-3 text-[12px]">
            <dt className="text-subtle">Акцент</dt>
            <dd className="flex items-center gap-1.5 text-muted-foreground">
              <span className="size-2.25 rounded-[3px] bg-primary" />
              #D7FF3E
            </dd>
          </div>
        </dl>

        <div className="mt-3 border-t border-border pt-3">
          <SyncStatus />
        </div>

        <div className="mt-3 flex items-center justify-between gap-2 border-t border-border pt-3.5 text-[11px]">
          <span className="font-semibold tracking-[0.08em] text-subtle">
            GYM · v0.3
          </span>
          <span className="rounded-full bg-primary/12 px-1.75 py-0.75 text-[10.5px] font-semibold text-primary">
            PWA
          </span>
        </div>
      </aside>

      <div className="flex min-h-0 flex-col items-center gap-4 max-lg:w-full max-lg:flex-1 max-lg:gap-0">
        <div className="relative flex w-full flex-col overflow-hidden bg-background max-lg:flex-1 lg:phone-frame lg:h-[min(844px,calc(100svh-96px))] lg:w-[390px] lg:rounded-[44px]">
          <div className="hidden h-11 shrink-0 items-center justify-between px-6.5 text-foreground lg:flex">
            <span className="tabular text-[14.5px] font-semibold tracking-[0.02em]">
              9:41
            </span>
            <span className="flex items-center gap-1.25">
              <Signal size={14} strokeWidth={2.5} />
              <Wifi size={14} strokeWidth={2.5} />
              <BatteryFull size={17} strokeWidth={2} />
            </span>
          </div>

          <div className="flex items-center justify-between gap-2 px-3 pt-[calc(env(safe-area-inset-top)+0.5rem)] lg:hidden">
            <SyncStatus />
            <Link
              to="/settings"
              className="grid size-7 shrink-0 place-items-center rounded-full border border-border text-muted-foreground"
              aria-label="Настройки"
            >
              <Settings size={14} />
            </Link>
          </div>

          <div
            ref={setOverlayElement}
            className="relative flex min-h-0 flex-1 flex-col [transform:translateZ(0)]"
          >
            <OverlayContainerContext.Provider value={overlayElement}>
              <div className="flex min-h-0 flex-1 flex-col">
                <Outlet />
              </div>
              {pathname !== '/design' ? <BottomNav /> : null}
              <Toaster position="top-center" offset={56} />
              <PwaUpdate />
            </OverlayContainerContext.Provider>
          </div>

          <span className="pointer-events-none absolute bottom-1.75 left-1/2 z-[80] hidden h-1 w-28 -translate-x-1/2 rounded-full bg-white/40 lg:block" />
        </div>

        <p className="text-[12px] tracking-[0.02em] text-subtle max-lg:hidden">
          Данные сохраняются локально и синхронизируются с Google Таблицей
        </p>
      </div>
    </div>
  )
}
