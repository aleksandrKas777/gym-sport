import { useMemo, useRef, useState } from 'react'
import { FileUp, LoaderCircle, Upload } from 'lucide-react'
import { toast } from 'sonner'
import {
  Badge,
  Button,
  Card,
  Label,
  SectionHead,
} from '@/components'
import { importLegacyPlan } from '@/lib/import/apply'
import {
  parseLegacySheetCsv,
  type LegacyImportPlan,
} from '@/lib/import/legacy-sheet'
import { isSyncConfigured } from '@/lib/sync/config'
import { runSync } from '@/lib/sync/engine'

export const ImportCard = () => {
  const fileRef = useRef<HTMLInputElement>(null)
  const [fileName, setFileName] = useState<string | null>(null)
  const [text, setText] = useState('')
  const [plan, setPlan] = useState<LegacyImportPlan | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const totals = useMemo(() => {
    if (!plan) return null
    return {
      workouts: plan.workouts.length,
      exercises: new Set(
        plan.workouts.flatMap((workout) =>
          workout.sets.map((set) => set.exercise),
        ),
      ).size,
      sets: plan.workouts.reduce(
        (sum, workout) => sum + workout.sets.length,
        0,
      ),
    }
  }, [plan])

  const parse = (raw: string) => {
    setError(null)
    setPlan(null)
    try {
      setPlan(parseLegacySheetCsv(raw))
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : 'Не удалось разобрать CSV',
      )
    }
  }

  const handleFile = async (file: File | undefined) => {
    if (!file) return
    setFileName(file.name)
    setError(null)
    try {
      parse(await file.text())
    } catch {
      setError('Не удалось прочитать файл')
    }
  }

  const handleImport = async () => {
    if (!plan) return
    setBusy(true)
    try {
      const result = await importLegacyPlan(plan)
      if (result.workouts === 0) {
        toast.info('Новых тренировок нет', {
          description: `Все ${result.skippedWorkouts} дат уже есть в приложении.`,
        })
      } else {
        toast.success('Тренировки импортированы', {
          description: `${result.workouts} тренировок · ${result.sets} подходов · ${result.exercises} новых упражнений`,
        })
      }

      setPlan(null)
      setText('')
      setFileName(null)

      if (result.workouts > 0 && (await isSyncConfigured())) {
        const sync = await runSync()
        if (sync.ok) {
          toast.success('Синхронизировано', {
            description: `Отправлено записей: ${sync.pushed}`,
          })
        } else {
          toast.error('Не удалось синхронизировать', {
            description: sync.error,
          })
        }
      }
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : 'Не удалось импортировать',
      )
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card className="gap-3">
      <SectionHead
        title="Импорт тренировок"
        subtitle="CSV из Google Таблицы"
        action={<Badge variant="outline">разово</Badge>}
      />

      <p className="text-[11.5px] leading-relaxed text-subtle">
        В Google Таблице выбери «Файл → Скачать → CSV», затем загрузи файл
        или вставь содержимое ниже. Повторный импорт не создаст дубли.
      </p>

      <input
        ref={fileRef}
        type="file"
        accept=".csv,text/csv"
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0]
          event.target.value = ''
          void handleFile(file)
        }}
      />

      <Button
        variant="secondary"
        className="w-full"
        disabled={busy}
        onClick={() => fileRef.current?.click()}
      >
        <FileUp size={15} />
        Выбрать CSV-файл
      </Button>

      {fileName ? (
        <span className="truncate text-[10.5px] text-subtle">
          Файл: {fileName}
        </span>
      ) : null}

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="settings-import-csv">
          …или вставь CSV текстом
        </Label>
        <textarea
          id="settings-import-csv"
          value={text}
          onChange={(event) => setText(event.target.value)}
          rows={3}
          spellCheck={false}
          placeholder=",19.01.2026,21.01.2026&#10;Жим штанги лежа,60кг,,"
          className="w-full min-w-0 resize-y rounded-[14px] border border-border bg-secondary px-3.5 py-2.5 font-mono text-[10.5px] text-foreground outline-none placeholder:text-subtle focus-visible:border-ring/40 focus-visible:ring-3 focus-visible:ring-ring/10"
        />
      </div>

      <Button
        variant="secondary"
        size="sm"
        disabled={busy || text.trim().length === 0}
        onClick={() => parse(text)}
      >
        Разобрать CSV
      </Button>

      {error ? (
        <p className="rounded-[10px] border border-danger/30 bg-danger/10 px-3 py-2 text-[11.5px] leading-relaxed text-danger">
          {error}
        </p>
      ) : null}

      {plan && totals ? (
        <div className="flex flex-col gap-2.5 rounded-[12px] border border-primary/25 bg-primary/6 px-3 py-2.5">
          <span className="text-[11.5px] font-semibold text-primary">
            Готово к импорту
          </span>

          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="flex flex-col gap-0.5">
              <span className="tabular text-[16px] font-bold">
                {totals.workouts}
              </span>
              <span className="text-[9px] tracking-[0.06em] text-subtle uppercase">
                тренировок
              </span>
            </div>
            <div className="flex flex-col gap-0.5">
              <span className="tabular text-[16px] font-bold">
                {totals.exercises}
              </span>
              <span className="text-[9px] tracking-[0.06em] text-subtle uppercase">
                упражнений
              </span>
            </div>
            <div className="flex flex-col gap-0.5">
              <span className="tabular text-[16px] font-bold">
                {totals.sets}
              </span>
              <span className="text-[9px] tracking-[0.06em] text-subtle uppercase">
                подходов
              </span>
            </div>
          </div>

          {plan.skippedExercises.length > 0 ? (
            <p className="text-[10.5px] leading-relaxed text-subtle">
              Пропущены: {plan.skippedExercises.join(', ')}
            </p>
          ) : null}

          {plan.warnings.length > 0 ? (
            <div className="flex flex-col gap-1">
              {plan.warnings.slice(0, 3).map((warning) => (
                <p
                  key={warning}
                  className="text-[10.5px] leading-relaxed text-warning"
                >
                  {warning}
                </p>
              ))}
              {plan.warnings.length > 3 ? (
                <p className="text-[10.5px] text-subtle">
                  и ещё {plan.warnings.length - 3} предупреждений
                </p>
              ) : null}
            </div>
          ) : null}

          <Button
            className="w-full"
            disabled={busy}
            onClick={() => void handleImport()}
          >
            {busy ? (
              <LoaderCircle className="animate-spin" />
            ) : (
              <Upload size={15} />
            )}
            Импортировать
          </Button>
        </div>
      ) : null}
    </Card>
  )
}
