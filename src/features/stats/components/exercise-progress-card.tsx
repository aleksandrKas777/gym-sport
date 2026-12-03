import { useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { ChevronDown } from 'lucide-react'
import {
  Badge,
  BottomSheet,
  Button,
  Card,
  Chip,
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
  listMuscleGroups,
  listRecentExerciseIds,
} from '@/lib/db/repositories'
import { currentPlainDate } from '@/lib/datetime'
import { formatClock, formatWeight } from '@/lib/format'
import { cn } from '@/lib/utils'

type RangeKey = '3m' | '6m' | '12m' | 'all'

const RANGE_OPTIONS: Array<{ value: RangeKey; label: string }> = [
  { value: '3m', label: '3 мес' },
  { value: '6m', label: '6 мес' },
  { value: '12m', label: 'Год' },
  { value: 'all', label: 'Всё' },
]

const RANGE_MONTHS: Record<Exclude<RangeKey, 'all'>, number> = {
  '3m': 3,
  '6m': 6,
  '12m': 12,
}

export const ExerciseProgressCard = () => {
  const exercises = useLiveQuery(() => listExercises(), [], [])
  const groups = useLiveQuery(() => listMuscleGroups(), [], [])
  const recentIds = useLiveQuery(() => listRecentExerciseIds(1), [], [])
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [pickerOpen, setPickerOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [range, setRange] = useState<RangeKey>('6m')

  const fromDate = useMemo(() => {
    if (range === 'all') return undefined
    return currentPlainDate()
      .with({ day: 1 })
      .subtract({ months: RANGE_MONTHS[range] })
  }, [range])

  const fallbackId = recentIds[0] ?? exercises[0]?.id ?? null
  const activeId =
    selectedId &&
    exercises.some((exercise) => exercise.id === selectedId)
      ? selectedId
      : fallbackId

  const history = useLiveQuery(
    () =>
      activeId
        ? getExercisePerformanceHistory(
            activeId,
            fromDate ? { from: fromDate } : undefined,
          )
        : Promise.resolve(null),
    [activeId, fromDate],
    null,
  )
  const best = useLiveQuery(
    () =>
      activeId
        ? getExerciseBestResult(
            activeId,
            fromDate ? { from: fromDate } : undefined,
          )
        : Promise.resolve(null),
    [activeId, fromDate],
    null,
  )

  const selected = exercises.find(
    (exercise) => exercise.id === activeId,
  )
  const points = history?.points ?? []
  const metric = history?.metric ?? 'weight'
  const isWeight = metric === 'weight'
  const isDuration = metric === 'duration'
  const first = points[0]
  const last = points[points.length - 1]
  const delta = first && last ? last.value - first.value : 0

  const formatValue = (value: number): string =>
    isWeight
      ? `${formatWeight(value)} кг`
      : isDuration
        ? formatClock(value)
        : `${value} повт.`

  const filtered = useMemo(() => {
    const search = query.trim().toLowerCase()
    if (!search) return exercises
    return exercises.filter(
      (exercise) =>
        exercise.name.toLowerCase().includes(search) ||
        exercise.muscle.toLowerCase().includes(search),
    )
  }, [exercises, query])

  const grouped = useMemo(() => {
    const groupById = new Map(groups.map((group) => [group.id, group]))
    const order = new Map(groups.map((group, index) => [group.id, index]))
    const sections = new Map<
      string,
      { id: string; name: string; items: typeof filtered }
    >()

    for (const exercise of filtered) {
      const group = groupById.get(exercise.muscleGroupId)
      const id = group?.id ?? exercise.muscleGroupId
      const name = group?.name ?? exercise.muscle
      const section = sections.get(id) ?? { id, name, items: [] }
      section.items.push(exercise)
      sections.set(id, section)
    }

    return [...sections.values()].sort(
      (left, right) =>
        (order.get(left.id) ?? 999) - (order.get(right.id) ?? 999),
    )
  }, [filtered, groups])

  return (
    <Card className="gap-3">
      <SectionHead
        title="Прогресс упражнения"
        subtitle={
          isWeight
            ? 'Рабочий вес лучшего подхода за период'
            : isDuration
              ? 'Время лучшего подхода за период'
              : 'Повторы лучшего подхода за период'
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

      <div className="flex flex-wrap items-center gap-1.5">
        {RANGE_OPTIONS.map((option) => (
          <Chip
            key={option.value}
            selected={range === option.value}
            onClick={() => setRange(option.value)}
          >
            {option.label}
          </Chip>
        ))}
      </div>

      {points.length > 1 ? (
        <>
          <div className="flex items-center justify-between gap-2">
            <span className="text-[12px] text-subtle">
              {points.length} тренировок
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
        <p className="py-4 text-center text-[12.5px] leading-relaxed text-subtle">
          {exercises.length === 0
            ? 'Сначала добавь упражнение в библиотеку.'
            : selected
              ? 'За выбранный период нужно минимум две тренировки.'
              : 'Выбери упражнение.'}
        </p>
      )}

      {best ? (
        <div
          className={cn(
            'grid gap-2.5 border-t border-border pt-2.75',
            best.metric === 'weight' && best.weight > 0
              ? 'grid-cols-2'
              : 'grid-cols-1',
          )}
        >
          <div className="flex flex-col gap-0.5">
            <span className="text-[10.5px] font-semibold tracking-[0.07em] text-subtle uppercase">
              Лучший подход
            </span>
            <span className="tabular text-[14px] font-semibold">
              {best.metric === 'weight'
                ? `${formatWeight(best.weight)} кг × ${best.reps}`
                : best.metric === 'duration'
                  ? formatClock(best.reps)
                  : `${best.reps} повторений`}
            </span>
          </div>
          {best.metric === 'weight' && best.weight > 0 ? (
            <div className="flex flex-col gap-0.5 border-l border-border pl-3">
              <span className="text-[10.5px] font-semibold tracking-[0.07em] text-subtle uppercase">
                Расчётный 1ПМ
              </span>
              <span className="tabular text-[14px] font-semibold">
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

        {grouped.length > 0 ? (
          <div className="flex flex-col gap-4">
            {grouped.map((section) => (
              <section
                key={section.id}
                className="flex flex-col gap-2"
              >
                <SectionHead
                  title={section.name}
                  subtitle={`${section.items.length} упражн.`}
                />
                <Card className="gap-0 overflow-hidden p-0">
                  <div className="divide-y divide-border">
                    {section.items.map((exercise) => (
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
              </section>
            ))}
          </div>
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
