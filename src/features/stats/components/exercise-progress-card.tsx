import { useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { ChevronDown } from 'lucide-react'
import {
  Badge,
  BottomSheet,
  Button,
  Card,
  EmptyState,
  ExerciseRow,
  LineChart,
  SearchField,
  SectionHead,
} from '@/components'
import {
  getExerciseBestResult,
  getExercisePerformanceHistory,
  listExercises,
  listRecentExerciseIds,
} from '@/lib/db/repositories'
import { formatWeight } from '@/lib/format'
import { cn } from '@/lib/utils'

export const ExerciseProgressCard = () => {
  const exercises = useLiveQuery(() => listExercises(), [], [])
  const recentIds = useLiveQuery(() => listRecentExerciseIds(1), [], [])
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [pickerOpen, setPickerOpen] = useState(false)
  const [query, setQuery] = useState('')

  const fallbackId = recentIds[0] ?? exercises[0]?.id ?? null
  const activeId =
    selectedId &&
    exercises.some((exercise) => exercise.id === selectedId)
      ? selectedId
      : fallbackId

  const history = useLiveQuery(
    () =>
      activeId
        ? getExercisePerformanceHistory(activeId)
        : Promise.resolve(null),
    [activeId],
    null,
  )
  const best = useLiveQuery(
    () =>
      activeId
        ? getExerciseBestResult(activeId)
        : Promise.resolve(null),
    [activeId],
    null,
  )

  const selected = exercises.find(
    (exercise) => exercise.id === activeId,
  )
  const points = history?.points.slice(-8) ?? []
  const isWeight = history?.metric !== 'reps'
  const first = points[0]
  const last = points[points.length - 1]
  const delta = first && last ? last.value - first.value : 0

  const formatValue = (value: number): string =>
    isWeight ? `${formatWeight(value)} кг` : `${value} повт.`

  const filtered = useMemo(() => {
    const search = query.trim().toLowerCase()
    if (!search) return exercises
    return exercises.filter(
      (exercise) =>
        exercise.name.toLowerCase().includes(search) ||
        exercise.muscle.toLowerCase().includes(search),
    )
  }, [exercises, query])

  return (
    <Card className="gap-3">
      <SectionHead
        title="Прогресс упражнения"
        subtitle={
          isWeight ? 'Рабочий вес лучшего подхода' : 'Повторы лучшего подхода'
        }
        action={
          <Button
            variant="secondary"
            size="sm"
            className="max-w-[168px]"
            disabled={exercises.length === 0}
            onClick={() => setPickerOpen(true)}
          >
            <span className="truncate">
              {selected?.name ?? 'Выбрать'}
            </span>
            <ChevronDown size={14} />
          </Button>
        }
      />

      {points.length > 1 ? (
        <>
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10.5px] text-subtle">
              Последние {points.length} тренировок
            </span>
            <Badge
              variant={
                delta > 0
                  ? 'success'
                  : delta < 0
                    ? 'danger'
                    : 'outline'
              }
            >
              {delta > 0 ? '+' : ''}
              {formatValue(Math.abs(delta))}
            </Badge>
          </div>
          <LineChart
            data={points}
            height={140}
            format={formatValue}
          />
        </>
      ) : (
        <p className="py-4 text-center text-[11px] leading-relaxed text-subtle">
          {exercises.length === 0
            ? 'Сначала добавь упражнение в библиотеку.'
            : selected
              ? 'Нужно минимум две тренировки с этим упражнением, чтобы увидеть прогресс.'
              : 'Выбери упражнение.'}
        </p>
      )}

      {best ? (
        <div
          className={cn(
            'grid gap-2.5 border-t border-border pt-2.75',
            best.metric === 'weight' ? 'grid-cols-2' : 'grid-cols-1',
          )}
        >
          <div className="flex flex-col gap-0.5">
            <span className="text-[9px] font-semibold tracking-[0.07em] text-subtle uppercase">
              Лучший подход
            </span>
            <span className="tabular text-[12.5px] font-semibold">
              {best.metric === 'weight'
                ? `${formatWeight(best.weight)} кг × ${best.reps}`
                : `${best.reps} повторений`}
            </span>
          </div>
          {best.metric === 'weight' ? (
            <div className="flex flex-col gap-0.5 border-l border-border pl-3">
              <span className="text-[9px] font-semibold tracking-[0.07em] text-subtle uppercase">
                Расчётный 1ПМ
              </span>
              <span className="tabular text-[12.5px] font-semibold">
                {formatWeight(best.weight * (1 + best.reps / 30))} кг
              </span>
            </div>
          ) : null}
        </div>
      ) : null}

      <BottomSheet
        open={pickerOpen}
        onOpenChange={(open) => {
          setPickerOpen(open)
          if (!open) setQuery('')
        }}
        title="Выбери упражнение"
        description="Прогресс по лучшему подходу за тренировку"
      >
        <SearchField
          value={query}
          onValueChange={setQuery}
          placeholder="Жим, тяга, присед…"
        />

        {filtered.length > 0 ? (
          <Card className="gap-0 overflow-hidden p-0">
            <div className="divide-y divide-border">
              {filtered.map((exercise) => (
                <ExerciseRow
                  key={exercise.id}
                  exercise={exercise}
                  added={exercise.id === activeId}
                  onClick={() => {
                    setSelectedId(exercise.id)
                    setPickerOpen(false)
                    setQuery('')
                  }}
                />
              ))}
            </div>
          </Card>
        ) : (
          <EmptyState
            title="Ничего не найдено"
            description="Попробуй другое название упражнения."
          />
        )}
      </BottomSheet>
    </Card>
  )
}
