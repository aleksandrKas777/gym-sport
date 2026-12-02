import { useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import {
  ArrowLeft,
  Cloud,
  Database,
  LoaderCircle,
  ShieldCheck,
  Sparkles,
} from 'lucide-react'
import {
  Badge,
  Button,
  Card,
  Input,
  Label,
} from '@/components'
import {
  connectToTable,
  inspectTable,
  skipOnboarding,
} from '@/lib/sync/connect'
import type { ConnectionCheck } from '@/lib/sync/connect'
import {
  connectionFormSchema,
  type ConnectionForm,
} from '@/lib/sync/form'

type Step = 'form' | 'checking' | 'confirm' | 'working'

const DEFAULT_FORM: ConnectionForm = { endpoint: '', token: '' }

export const OnboardingFlow = () => {
  const navigate = useNavigate()
  const [form, setForm] = useState<ConnectionForm>(DEFAULT_FORM)
  const [step, setStep] = useState<Step>('form')
  const [check, setCheck] = useState<ConnectionCheck | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [progress, setProgress] = useState('')

  const updateField = (field: keyof ConnectionForm, value: string) => {
    setForm((current) => ({ ...current, [field]: value }))
    setError(null)
  }

  const handleCheck = async () => {
    const parsed = connectionFormSchema.safeParse(form)
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Проверь поля')
      return
    }

    setStep('checking')
    setError(null)
    try {
      const result = await inspectTable(
        parsed.data.endpoint,
        parsed.data.token,
      )
      setForm(parsed.data)
      setCheck(result)
      setStep('confirm')
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : 'Не удалось подключиться',
      )
      setStep('form')
    }
  }

  const handleConnect = async () => {
    if (!check) return
    setStep('working')
    setError(null)
    try {
      await connectToTable({
        endpoint: form.endpoint,
        token: form.token,
        mode: check.mode,
        onProgress: setProgress,
      })
      await navigate({ to: '/workout' })
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : 'Не удалось подключиться',
      )
      setStep('confirm')
    }
  }

  const handleSkip = async () => {
    setStep('working')
    setProgress('Готовим локальную библиотеку упражнений…')
    try {
      await skipOnboarding()
      await navigate({ to: '/workout' })
    } catch (cause) {
      const message =
        cause instanceof Error ? cause.message : 'Неизвестная ошибка'
      setError(`Не удалось подготовить локальные данные: ${message}`)
      setStep('form')
    }
  }

  const total =
    (check?.data.counts.exercises ?? 0) +
    (check?.data.counts.workouts ?? 0) +
    (check?.data.counts.workoutExercises ?? 0) +
    (check?.data.counts.sets ?? 0)

  return (
    <div className="app-canvas flex min-h-svh items-center justify-center p-4">
      <div className="flex w-full max-w-[420px] flex-col gap-5">
        <div className="flex flex-col items-center gap-3 text-center">
          <span className="grid size-14 place-items-center rounded-[18px] bg-primary text-2xl font-extrabold tracking-[-0.04em] text-primary-foreground shadow-[0_10px_30px_rgba(215,255,62,0.2)]">
            G
          </span>
          <div className="flex flex-col gap-1">
            <h1 className="text-[28px] leading-tight font-bold tracking-[-0.03em]">
              GYM
            </h1>
            <p className="text-[14px] leading-relaxed text-muted-foreground">
              Дневник тренировок, который работает офлайн и синхронизируется
              с твоей Google Таблицей.
            </p>
          </div>
        </div>

        {step === 'form' ? (
          <Card className="gap-4 p-4">
            <div className="flex items-center gap-2">
              <Cloud size={17} className="text-primary" />
              <h2 className="text-[16.5px] font-semibold">
                Подключение к таблице
              </h2>
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="sync-endpoint">URL веб-приложения</Label>
              <Input
                id="sync-endpoint"
                value={form.endpoint}
                onChange={(event) =>
                  updateField('endpoint', event.target.value)
                }
                placeholder="https://script.google.com/macros/s/.../exec"
                autoComplete="off"
                spellCheck={false}
              />
              <span className="text-[12px] leading-relaxed text-subtle">
                Это ссылка на Apps Script, привязанный к таблице. Обычная
                ссылка вида docs.google.com не подойдёт.
              </span>
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="sync-token">Токен синхронизации</Label>
              <Input
                id="sync-token"
                type="password"
                value={form.token}
                onChange={(event) =>
                  updateField('token', event.target.value)
                }
                placeholder="Секретный токен из setup()"
                autoComplete="off"
                spellCheck={false}
              />
            </div>

            {error ? (
              <p className="rounded-[10px] border border-danger/30 bg-danger/10 px-3 py-2 text-[13px] leading-relaxed text-danger">
                {error}
              </p>
            ) : null}

            <Button className="w-full" onClick={() => void handleCheck()}>
              <ShieldCheck size={16} />
              Проверить подключение
            </Button>

            <details className="rounded-[12px] border border-border bg-secondary/40 px-3 py-2.5">
              <summary className="cursor-pointer text-[13px] font-semibold text-muted-foreground">
                Как получить URL и токен
              </summary>
              <ol className="mt-2 flex list-decimal flex-col gap-1.5 pl-4 text-[12px] leading-relaxed text-subtle">
                <li>Создай пустую Google Таблицу.</li>
                <li>
                  Открой Extensions → Apps Script и вставь файлы из папки
                  apps-script репозитория.
                </li>
                <li>
                  Выполни функцию setup() — она создаст листы и выведет токен
                  в журнал.
                </li>
                <li>
                  Deploy → New deployment → Web app, доступ «Anyone».
                </li>
                <li>
                  Скопируй URL, заканчивающийся на /exec, и токен из журнала.
                </li>
              </ol>
            </details>

            <button
              type="button"
              onClick={() => void handleSkip()}
              className="text-[12.5px] font-medium text-subtle underline-offset-2 transition-colors hover:text-foreground hover:underline"
            >
              Продолжить без синхронизации
            </button>
          </Card>
        ) : null}

        {step === 'checking' ? (
          <Card className="items-center gap-3 p-6 text-center">
            <LoaderCircle
              size={26}
              className="animate-spin text-primary"
            />
            <p className="text-[14.5px] font-semibold">Проверяем таблицу…</p>
            <p className="text-[12.5px] text-subtle">
              Обычно это занимает 1–3 секунды.
            </p>
          </Card>
        ) : null}

        {step === 'confirm' && check ? (
          <Card className="gap-4 p-4">
            <div className="flex items-start gap-2.5">
              <span className="grid size-9 shrink-0 place-items-center rounded-[11px] border border-primary/35 bg-primary/12 text-primary">
                <Database size={18} />
              </span>
              <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                <h2 className="text-[16.5px] font-semibold">
                  {check.mode === 'init'
                    ? 'Таблица пустая'
                    : 'В таблице уже есть данные'}
                </h2>
                <p className="text-[12.5px] leading-relaxed text-subtle">
                  {check.mode === 'init'
                    ? 'Создадим структуру и загрузим стартовый каталог упражнений.'
                    : 'Загрузим записи в приложение. Локальные черновики будут заменены данными таблицы.'}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="rounded-[11px] border border-border bg-secondary px-3 py-2">
                <span className="text-[10.5px] font-semibold tracking-[0.07em] text-subtle uppercase">
                  Упражнения
                </span>
                <strong className="tabular block text-sm">
                  {check.data.counts.exercises}
                </strong>
              </div>
              <div className="rounded-[11px] border border-border bg-secondary px-3 py-2">
                <span className="text-[10.5px] font-semibold tracking-[0.07em] text-subtle uppercase">
                  Тренировки
                </span>
                <strong className="tabular block text-sm">
                  {check.data.counts.workouts}
                </strong>
              </div>
              <div className="rounded-[11px] border border-border bg-secondary px-3 py-2">
                <span className="text-[10.5px] font-semibold tracking-[0.07em] text-subtle uppercase">
                  Упражнения в тренировках
                </span>
                <strong className="tabular block text-sm">
                  {check.data.counts.workoutExercises}
                </strong>
              </div>
              <div className="rounded-[11px] border border-border bg-secondary px-3 py-2">
                <span className="text-[10.5px] font-semibold tracking-[0.07em] text-subtle uppercase">
                  Подходы
                </span>
                <strong className="tabular block text-sm">
                  {check.data.counts.sets}
                </strong>
              </div>
            </div>

            {total > 0 ? (
              <Badge variant="accent" className="w-fit gap-1">
                <Sparkles size={11} />
                Найдено {total} записей
              </Badge>
            ) : null}

            {error ? (
              <p className="rounded-[10px] border border-danger/30 bg-danger/10 px-3 py-2 text-[13px] leading-relaxed text-danger">
                {error}
              </p>
            ) : null}

            <Button
              className="w-full"
              onClick={() => void handleConnect()}
            >
              {check.mode === 'init'
                ? 'Инициализировать и подключить'
                : 'Загрузить данные и подключить'}
            </Button>
            <Button
              variant="ghost"
              className="w-full"
              onClick={() => {
                setCheck(null)
                setError(null)
                setStep('form')
              }}
            >
              <ArrowLeft size={14} />
              Назад
            </Button>
          </Card>
        ) : null}

        {step === 'working' ? (
          <Card className="items-center gap-3 p-6 text-center">
            <LoaderCircle
              size={26}
              className="animate-spin text-primary"
            />
            <p className="text-[14.5px] font-semibold">
              {progress || 'Подключаемся…'}
            </p>
            <p className="text-[12.5px] text-subtle">
              Не закрывай приложение.
            </p>
          </Card>
        ) : null}

        <p className="text-center text-[11.5px] leading-relaxed text-subtle">
          Данные хранятся в браузере и в твоей Google Таблице. Приложение не
          отправляет их на сторонние серверы.
        </p>
      </div>
    </div>
  )
}
