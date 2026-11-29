import { useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import {
  Check,
  CheckCheck,
  Dumbbell,
  Ellipsis,
  LoaderCircle,
  Plus,
  Timer,
  Weight,
} from 'lucide-react'
import { toast } from 'sonner'
import {
  BottomSheet,
  Button,
  Card,
  Chip,
  EmptyState,
  ExerciseCard,
  ExerciseRow,
  IconButton,
  PageHeader,
  SearchField,
} from '@/components'
import {
  addExerciseToWorkout,
  addSet,
  finishWorkout,
  getActiveWorkout,
  getWorkoutExercises,
  listExercises,
  listLastPerformances,
  listMuscleGroups,
  startWorkout,
  updateSet,
} from '@/lib/db/repositories'
import {
  formatClock,
  formatLongDate,
  formatNumber,
} from '@/lib/format'
import { runSync } from '@/lib/sync/engine'
import type {
  Exercise,
  ExercisePerformanceHint,
  WorkoutExercise,
  WorkoutSet,
} from '@/types'

type RestState = {
  exerciseId: string
  left: number
  total: number
}

const EMPTY_EXERCISES: WorkoutExercise[] = []
const EMPTY_PERFORMANCES: Record<string, ExercisePerformanceHint> = {}

const StatPill = ({
  icon,
  value,
  label,
}: {
  icon: ReactNode
  value: string
  label: string
}) => {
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

const dateLabel = (iso: string): string => {
  const formatted = formatLongDate(iso)
  return formatted.charAt(0).toUpperCase() + formatted.slice(1)
}

const LoadingState = () => (
  <Card className="mx-4 mt-2 flex-row items-center justify-center gap-2 py-8">
    <LoaderCircle size={18} className="animate-spin text-primary" />
    <span className="text-[12px] text-subtle">Загружаем тренировку…</span>
  </Card>
)

export const WorkoutPage = () => {
  const data = useLiveQuery(async () => {
    const workout = await getActiveWorkout()
    if (!workout) return { workout: null, exercises: [] as WorkoutExercise[] }
    return {
      workout,
      exercises: await getWorkoutExercises(workout.id),
    }
  }, [])
  const exercisesList = useLiveQuery(() => listExercises(), [], [])
  const groups = useLiveQuery(() => listMuscleGroups(), [], [])
  const lastPerformances = useLiveQuery(
    () =>
      listLastPerformances(
        exercisesList.map((exercise) => exercise.id),
      ),
    [exercisesList],
    EMPTY_PERFORMANCES,
  )
  const [rest, setRest] = useState<RestState | null>(null)
  const [sheetOpen, setSheetOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [groupFilter, setGroupFilter] = useState<string | 'all'>('all')
  const [now, setNow] = useState(() => Date.now())

  const restId = rest?.exerciseId

  useEffect(() => {
    const interval = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(interval)
  }, [])

  useEffect(() => {
    if (!restId) return
    const interval = window.setInterval(() => {
      setRest((current) => {
        if (!current || current.left <= 1) return null
        return { ...current, left: current.left - 1 }
      })
    }, 1000)
    return () => window.clearInterval(interval)
  }, [restId])

  const exercises = data?.exercises ?? EMPTY_EXERCISES
  const workout = data?.workout ?? null

  const doneSets = exercises.reduce(
    (sum, exercise) => sum + exercise.sets.filter((set) => set.done).length,
    0,
  )
  const totalSets = exercises.reduce(
    (sum, exercise) => sum + exercise.sets.length,
    0,
  )
  const volume = exercises.reduce(
    (sum, exercise) =>
      sum +
      exercise.sets
        .filter((set) => set.done)
        .reduce((setSum, set) => setSum + set.weight * set.reps, 0),
    0,
  )

  const elapsed = workout
    ? Math.max(0, Math.round((now - new Date(workout.startedAt).getTime()) / 1000))
    : 0

  const filteredExercises = useMemo(() => {
    const search = query.trim().toLowerCase()
    return exercisesList.filter((exercise) => {
      const matchesGroup =
        groupFilter === 'all' ||
        exercise.muscleGroupId === groupFilter
      const matchesQuery =
        !search ||
        exercise.name.toLowerCase().includes(search) ||
        exercise.equipment.toLowerCase().includes(search)
      return matchesGroup && matchesQuery
    })
  }, [exercisesList, query, groupFilter])

  const addedIds = useMemo(
    () => new Set(exercises.map((exercise) => exercise.exerciseId)),
    [exercises],
  )

  const toggleSet = (exerciseId: string, setId: string) => {
    const exercise = exercises.find((item) => item.id === exerciseId)
    const set = exercise?.sets.find((item) => item.id === setId)
    if (!set) return

    const nextDone = !set.done
    void updateSet(setId, { done: nextDone })

    if (nextDone) {
      setRest({ exerciseId, left: 90, total: 90 })
    } else if (rest?.exerciseId === exerciseId) {
      setRest(null)
    }
  }

  const changeSet = (
    setId: string,
    patch: Partial<Pick<WorkoutSet, 'weight' | 'reps'>>,
  ) => {
    void updateSet(setId, patch)
  }

  const handleAddSet = (exerciseId: string) => {
    void addSet(exerciseId)
  }

  const addRest = (exerciseId: string) => {
    setRest((current) =>
      current && current.exerciseId === exerciseId
        ? { ...current, left: current.left + 30, total: current.total + 30 }
        : current,
    )
  }

  const addExercise = (exercise: Exercise) => {
    if (!workout || addedIds.has(exercise.id)) return
    void addExerciseToWorkout(workout.id, exercise)
    setSheetOpen(false)
    setQuery('')
    setGroupFilter('all')
    toast.success('Упражнение добавлено', {
      description: exercise.name,
    })
  }

  const closeSheet = () => {
    setSheetOpen(false)
    setQuery('')
    setGroupFilter('all')
  }

  const handleStart = () => {
    void startWorkout()
  }

  const handleFinish = async () => {
    if (!workout) return
    const result = await finishWorkout(workout.id)
    if (!result) return
    toast.success('Тренировка сохранена', {
      description: `${formatNumber(result.volumeKg)} кг · ${doneSets} подходов`,
    })
    setRest(null)
    void runSync()
  }

  return (
    <div className="screen-glow flex h-full min-h-0 flex-col">
      <PageHeader
        eyebrow={workout ? dateLabel(workout.startedAt) : 'Сегодня'}
        title={workout?.title ?? 'Тренировка'}
        action={
          <IconButton
            label="Настройки тренировки"
            variant="secondary"
            size="icon"
          >
            <Ellipsis size={18} />
          </IconButton>
        }
      >
        {workout ? (
          <div className="grid grid-cols-3 gap-1.75">
            <StatPill
              icon={<Timer size={14} />}
              value={formatClock(elapsed)}
              label="время"
            />
            <StatPill
              icon={<Weight size={14} />}
              value={`${formatNumber(volume)} кг`}
              label="тоннаж"
            />
            <StatPill
              icon={<CheckCheck size={14} />}
              value={`${doneSets} / ${totalSets}`}
              label="подходы"
            />
          </div>
        ) : null}
      </PageHeader>

      <div className="scroll-y min-h-0 flex-1">
        {data === undefined ? (
          <LoadingState />
        ) : !workout ? (
          <div className="px-4 pt-2">
            <EmptyState
              icon={<Dumbbell size={20} />}
              title="Нет активной тренировки"
              description="Начни новую тренировку — подходы и упражнения сохранятся автоматически."
              action={
                <Button onClick={handleStart}>
                  <Plus size={15} />
                  Начать тренировку
                </Button>
              }
            />
          </div>
        ) : (
          <div className="flex flex-col gap-2.5 px-4 pt-0.5 pb-6">
            <div className="flex items-baseline justify-between gap-2 px-0.5 pb-0.5">
              <span className="eyebrow">Упражнения</span>
              <span className="text-[10.5px] text-subtle">
                {exercises.length} в тренировке
              </span>
            </div>

            {exercises.map((exercise, index) => (
              <ExerciseCard
                key={exercise.id}
                exercise={exercise}
                index={index + 1}
                rest={
                  rest?.exerciseId === exercise.id ? rest : null
                }
                onToggleSet={(setId) => toggleSet(exercise.id, setId)}
                onChangeSet={(setId, patch) =>
                  changeSet(setId, patch)
                }
                onAddSet={() => handleAddSet(exercise.id)}
                onAddRest={() => addRest(exercise.id)}
              />
            ))}

            {exercises.length === 0 ? (
              <Card className="py-6">
                <p className="text-center text-[12px] text-subtle">
                  Добавь первое упражнение, чтобы начать записывать подходы.
                </p>
              </Card>
            ) : null}

            <Button
              variant="secondary"
              size="lg"
              className="w-full"
              onClick={() => setSheetOpen(true)}
            >
              <Plus size={17} strokeWidth={2.5} />
              Добавить упражнение
            </Button>

            <div className="mt-1 flex flex-col gap-1.75">
              <Button
                size="lg"
                className="w-full"
                onClick={() => void handleFinish()}
              >
                <Check size={18} strokeWidth={3} />
                Завершить тренировку
              </Button>
              <p className="text-center text-[10.5px] text-subtle">
                Результат сохранится в историю и статистику
              </p>
            </div>
          </div>
        )}
      </div>

      <BottomSheet
        open={sheetOpen}
        onOpenChange={(open) => (open ? setSheetOpen(true) : closeSheet())}
        title="Добавить упражнение"
      >
        <SearchField
          value={query}
          onValueChange={setQuery}
          placeholder="Жим, тяга, присед…"
        />

        <div className="no-scrollbar -mx-4 flex shrink-0 gap-1.5 overflow-x-auto px-4">
          <Chip
            selected={groupFilter === 'all'}
            onClick={() => setGroupFilter('all')}
          >
            Все
          </Chip>
          {groups.map((group) => (
            <Chip
              key={group.id}
              selected={groupFilter === group.id}
              onClick={() => setGroupFilter(group.id)}
            >
              {group.name}
            </Chip>
          ))}
        </div>

        {filteredExercises.length > 0 ? (
          <Card className="gap-0 overflow-hidden p-0">
            <div className="divide-y divide-border">
              {filteredExercises.map((exercise) => (
                <ExerciseRow
                  key={exercise.id}
                  exercise={exercise}
                  added={addedIds.has(exercise.id)}
                  hint={
                    lastPerformances[exercise.id]
                      ? `${lastPerformances[exercise.id].relative} · ${lastPerformances[exercise.id].topSet}`
                      : undefined
                  }
                  onClick={() => addExercise(exercise)}
                />
              ))}
            </div>
          </Card>
        ) : (
          <EmptyState
            title="Ничего не найдено"
            description="Попробуй другое название или сбрось фильтр по группе мышц."
          />
        )}
      </BottomSheet>
    </div>
  )
}
