import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import {
  Check,
  Cloud,
  Database,
  LoaderCircle,
  RefreshCw,
  Settings2,
  ShieldCheck,
  Trash2,
  Unplug,
} from 'lucide-react'
import { toast } from 'sonner'
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  Input,
  Label,
  PageHeader,
  SectionHead,
} from '@/components'
import { countPendingChanges } from '@/lib/db/repositories'
import {
  connectToTable,
  disconnectSync,
  inspectTable,
  resetLocalData,
} from '@/lib/sync/connect'
import type { ConnectionCheck } from '@/lib/sync/connect'
import { getConnectedAt, getSyncConfig } from '@/lib/sync/config'
import { runSync } from '@/lib/sync/engine'
import { connectionFormSchema } from '@/lib/sync/form'
import { zonedFromInstant } from '@/lib/datetime'
import { useSyncStore } from '@/stores/useSyncStore'
import { ImportCard } from './import-card'

const formatDateTime = (iso: string | null | undefined): string => {
  if (!iso) return 'ещё не было'
  return zonedFromInstant(iso).toLocaleString('ru-RU', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  })
}

type PendingAction = {
  title: string
  description: string
  confirmLabel: string
  tone?: 'default' | 'danger'
  action: () => void | Promise<void>
}

export const SettingsPage = () => {
  const config = useLiveQuery(() => getSyncConfig(), [])
  const connectedAt = useLiveQuery(() => getConnectedAt(), [])
  const pending = useLiveQuery(() => countPendingChanges(), [], 0)
  const status = useSyncStore((state) => state.status)
  const lastSyncedAt = useSyncStore((state) => state.lastSyncedAt)

  const [editing, setEditing] = useState(false)
  const [endpoint, setEndpoint] = useState('')
  const [token, setToken] = useState('')
  const [check, setCheck] = useState<ConnectionCheck | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [pendingAction, setPendingAction] =
    useState<PendingAction | null>(null)

  const startEditing = () => {
    const openEditor = () => {
      setEndpoint(config?.endpoint ?? '')
      setToken('')
      setCheck(null)
      setError(null)
      setEditing(true)
    }

    if (!config) {
      openEditor()
      return
    }

    setPendingAction({
      title: 'Сменить таблицу?',
      description:
        'При подключении другой таблицы локальные данные будут заменены её содержимым.',
      confirmLabel: 'Продолжить',
      action: openEditor,
    })
  }

  const handleCheck = async () => {
    const parsed = connectionFormSchema.safeParse({ endpoint, token })
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Проверь поля')
      return
    }

    setBusy(true)
    setError(null)
    try {
      const result = await inspectTable(
        parsed.data.endpoint,
        parsed.data.token,
      )
      setEndpoint(parsed.data.endpoint)
      setToken(parsed.data.token)
      setCheck(result)
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : 'Не удалось подключиться',
      )
    } finally {
      setBusy(false)
    }
  }

  const handleConnect = async () => {
    if (!check) return
    setBusy(true)
    setError(null)
    try {
      await connectToTable({
        endpoint,
        token,
        mode: check.mode,
      })
      toast.success('Таблица подключена', {
        description: 'Данные синхронизированы.',
      })
      setEditing(false)
      setCheck(null)
      setToken('')
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : 'Не удалось подключиться',
      )
    } finally {
      setBusy(false)
    }
  }

  const handleSync = async () => {
    setBusy(true)
    const result = await runSync()
    setBusy(false)
    if (result.ok) {
      toast.success('Синхронизация завершена', {
        description: `Отправлено: ${result.pushed}, получено: ${result.pulled}`,
      })
    } else {
      toast.error('Синхронизация не удалась', {
        description: result.error,
      })
    }
  }

  const handleDisconnect = () => {
    setPendingAction({
      title: 'Отключить синхронизацию?',
      description: 'Локальные данные останутся на этом устройстве.',
      confirmLabel: 'Отключить',
      tone: 'danger',
      action: async () => {
        await disconnectSync()
        toast.success('Синхронизация отключена')
        setEditing(false)
      },
    })
  }

  const handleReset = () => {
    setPendingAction({
      title: 'Удалить локальные данные?',
      description: 'Таблица и её содержимое останутся без изменений.',
      confirmLabel: 'Удалить',
      tone: 'danger',
      action: async () => {
        setBusy(true)
        try {
          await resetLocalData()
          toast.success('Локальные данные очищены')
        } finally {
          setBusy(false)
        }
      },
    })
  }

  return (
    <div className="screen-glow flex h-full min-h-0 flex-col">
      <PageHeader
        title="Настройки"
        action={
          <span className="grid size-9 place-items-center rounded-[11px] border border-border bg-secondary text-muted-foreground">
            <Settings2 size={18} />
          </span>
        }
      />

      <div className="scroll-y min-h-0 flex-1">
        <div className="flex flex-col gap-3 px-4 pt-1 pb-6">
          <Card className="gap-3.5">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="grid size-9 place-items-center rounded-[11px] border border-border bg-secondary text-primary">
                  <Cloud size={17} />
                </span>
                <div className="flex flex-col">
                  <span className="text-[15px] font-semibold">
                    Google Таблица
                  </span>
                  <span className="text-[12px] text-subtle">
                    {config ? 'Подключена' : 'Не подключена'}
                  </span>
                </div>
              </div>
              <Badge
                variant={config ? 'success' : 'warning'}
                className="shrink-0"
              >
                {config
                  ? 'синхронизация'
                  : 'только локально'}
              </Badge>
            </div>

            {config ? (
              <div className="flex flex-col gap-2 rounded-[12px] border border-border bg-secondary/50 px-3 py-2.5">
                <span className="text-[10.5px] font-semibold tracking-[0.08em] text-subtle uppercase">
                  URL веб-приложения
                </span>
                <span className="truncate font-mono text-[12px] text-muted-foreground">
                  {config.endpoint}
                </span>
                <div className="flex items-center justify-between gap-2 border-t border-border pt-2 text-[12px]">
                  <span className="text-subtle">
                    Подключено: {formatDateTime(connectedAt)}
                  </span>
                  <span className="text-subtle">
                    Не отправлено: {pending}
                  </span>
                </div>
                <span className="text-[12px] text-subtle">
                  Последняя синхронизация: {formatDateTime(lastSyncedAt)}
                </span>
              </div>
            ) : (
              <p className="text-[13px] leading-relaxed text-subtle">
                Укажи URL Apps Script и токен, чтобы тренировки сохранялись
                в твоей таблице и подтягивались на других устройствах.
              </p>
            )}

            {!editing ? (
              <div className="grid grid-cols-2 gap-2">
                {config ? (
                  <>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => void handleSync()}
                      disabled={busy || status === 'syncing'}
                    >
                      {busy || status === 'syncing' ? (
                        <LoaderCircle className="animate-spin" />
                      ) : (
                        <RefreshCw size={15} />
                      )}
                      Синхронизировать
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={startEditing}
                    >
                      <Database size={15} />
                      Сменить таблицу
                    </Button>
                  </>
                ) : (
                  <Button className="col-span-2" onClick={startEditing}>
                    <Cloud size={15} />
                    Подключить таблицу
                  </Button>
                )}
              </div>
            ) : null}
          </Card>

          {editing ? (
            <Card className="gap-3.5">
              <SectionHead
                title="Подключение"
                subtitle="URL и токен хранятся только на этом устройстве"
              />

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="settings-endpoint">URL веб-приложения</Label>
                <Input
                  id="settings-endpoint"
                  value={endpoint}
                  onChange={(event) => {
                    setEndpoint(event.target.value)
                    setCheck(null)
                    setError(null)
                  }}
                  placeholder="https://script.google.com/macros/s/.../exec"
                  autoComplete="off"
                  spellCheck={false}
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="settings-token">Токен</Label>
                <Input
                  id="settings-token"
                  type="password"
                  value={token}
                  onChange={(event) => {
                    setToken(event.target.value)
                    setCheck(null)
                    setError(null)
                  }}
                  placeholder="Секретный токен"
                  autoComplete="off"
                  spellCheck={false}
                />
              </div>

              {error ? (
                <p className="rounded-[10px] border border-danger/30 bg-danger/10 px-3 py-2 text-[13px] leading-relaxed text-danger">
                  {error}
                </p>
              ) : null}

              {check ? (
                <div className="flex flex-col gap-2 rounded-[12px] border border-primary/25 bg-primary/6 px-3 py-2.5">
                  <span className="text-[13px] font-semibold text-primary">
                    {check.mode === 'init'
                      ? 'Таблица пустая — создадим структуру'
                      : 'Таблица заполнена — данные загрузим'}
                  </span>
                  <span className="text-[12px] text-subtle">
                    Упражнений: {check.data.counts.exercises}, тренировок:{' '}
                    {check.data.counts.workouts}, подходов:{' '}
                    {check.data.counts.sets}
                  </span>
                </div>
              ) : null}

              <div className="grid grid-cols-2 gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => void handleCheck()}
                  disabled={busy}
                >
                  {busy ? (
                    <LoaderCircle className="animate-spin" />
                  ) : (
                    <ShieldCheck size={15} />
                  )}
                  Проверить
                </Button>
                <Button
                  size="sm"
                  onClick={() => void handleConnect()}
                  disabled={busy || !check}
                >
                  <Check size={15} />
                  Подключить
                </Button>
              </div>
              <Button
                variant="ghost"
                className="w-full"
                onClick={() => {
                  setEditing(false)
                  setCheck(null)
                  setError(null)
                }}
              >
                Отмена
              </Button>
            </Card>
          ) : null}

          <ImportCard />

          <Card className="gap-3">
            <SectionHead
              title="Данные"
              subtitle="Локальная копия в браузере"
            />
            <Button
              variant="secondary"
              className="w-full"
              onClick={() => void handleReset()}
              disabled={busy}
            >
              <Trash2 size={15} />
              Очистить локальные данные
            </Button>
            {config ? (
              <Button
                variant="ghost"
                className="w-full text-danger hover:text-danger"
                onClick={() => void handleDisconnect()}
              >
                <Unplug size={15} />
                Отключить синхронизацию
              </Button>
            ) : null}
          </Card>

          <p className="px-1 text-center text-[11.5px] leading-relaxed text-subtle">
            GYM · PWA · данные в IndexedDB и Google Sheets
          </p>
        </div>
      </div>

      <ConfirmDialog
        open={pendingAction !== null}
        onOpenChange={(open) => {
          if (!open) setPendingAction(null)
        }}
        title={pendingAction?.title ?? ''}
        description={pendingAction?.description}
        confirmLabel={pendingAction?.confirmLabel}
        tone={pendingAction?.tone}
        onConfirm={async () => {
          await pendingAction?.action()
        }}
      />
    </div>
  )
}
