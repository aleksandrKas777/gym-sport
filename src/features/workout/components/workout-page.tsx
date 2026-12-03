import { useEffect, useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import {
  Check,
  CheckCheck,
  Dumbbell,
  LoaderCircle,
  Plus,
  Timer,
  X,
} from 'lucide-react'
import { toast } from 'sonner'
import {
  BottomSheet,
  Button,
  Card,
  Chip,
  ConfirmDialog,
  EmptyState,
  ExerciseCard,
  ExerciseRow,
  PageHeader,
  SearchField,
  SectionHead,
} from '@/components'
import {
  addExerciseToWorkout,
  addSet,
  cancelWorkout,
  finishWorkout,
  getActiveWorkout,
  getWorkoutExercises,
  listExercises,
  listLastPerformances,
  getLastWorkoutSummary,
  listMuscleGroups,
  removeExerciseFromWorkout,
  removeSet,
  startWorkout,
  updateSet,
} from '@/lib/db/repositories'
import { formatClock } from '@/lib/format'
import { instantFrom, nowMilliseconds } from '@/lib/datetime'
import { runSync } from '@/lib/sync/engine'
import type {
  Exercise,
  ExercisePerformanceHint,
  LastWorkoutSummary,
  WorkoutExercise,
  WorkoutSet,
} from '@/types'
import { LastWorkoutCard } from './last-workout-card'
import { StatPill } from './stat-pill'

type RestState = {
  exerciseId: string
  left: number
  total: number
}

const EMPTY_EXERCISES: WorkoutExercise[] = []
const EMPTY_PERFORMANCES: Record<string, ExercisePerformanceHint> = {}


const LoadingState = () => (
  <Card className="mx-4 mt-2 flex-row items-center justify-center gap-2 py-8">
    <LoaderCircle size={18} className="animate-spin text-primary" />
    <span className="text-[13.5px] text-subtle">Загружаем тренировку…</span>
  </Card>
)

export const WorkoutPage = () => {
  const data = useLiveQuery(async () => {
    const workout = await getActiveWorkout()
    if (!workout) {
      return {
        workout: null,
        exercises: [] as WorkoutExercise[],
        lastWorkout: await getLastWorkoutSummary(),
      }
    }
    return {
      workout,
      exercises: await getWorkoutExercises(workout.id),
      lastWorkout: null as LastWorkoutSummary | null,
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
  const [finishOpen, setFinishOpen] = useState(false)
  const [cancelOpen, setCancelOpen] = useState(false)
  const [exerciseToRemove, setExerciseToRemove] =
    useState<WorkoutExercise | null>(null)
  const [query, setQuery] = useState('')
  const [groupFilter, setGroupFilter] = useState<string | 'all'>('all')
  const [now, setNow] = useState(() => nowMilliseconds())

  const restId = rest?.exerciseId

  useEffect(() => {
    const interval = window.setInterval(
      () => setNow(nowMilliseconds()),
      1000,
    )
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
  const lastWorkout = data?.lastWorkout ?? null

  const doneSets = exercises.reduce(
    (sum, exercise) => sum + exercise.sets.filter((set) => set.done).length,
    0,
  )
  const totalSets = exercises.reduce(
    (sum, exercise) => sum + exercise.sets.length,
    0,
  )

  const elapsed = workout
    ? Math.max(
        0,
        Math.round(
          (now - instantFrom(workout.startedAt).epochMilliseconds) /
            1000,
        ),
      )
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
        (exercise.comment ?? '').toLowerCase().includes(search)
      return matchesGroup && matchesQuery
    })
  }, [exercisesList, query, groupFilter])

  const groupedExercises = useMemo(() => {
    const groupById = new Map(groups.map((group) => [group.id, group]))
    const order = new Map(groups.map((group, index) => [group.id, index]))
    const sections = new Map<
      string,
      { id: string; name: string; items: Exercise[] }
    >()

    for (const exercise of filteredExercises) {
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
  }, [filteredExercises, groups])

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
      description: `${doneSets} подходов`,
    })
    setRest(null)
    void runSync()
  }

  const requestFinish = () => {
    if (exercises.length > 0) {
      setFinishOpen(true)
      return
    }
    void handleFinish()
  }

  const removeExercise = async (exercise: WorkoutExercise) => {
    const removed = await removeExerciseFromWorkout(exercise.id)
    if (!removed) return
    if (rest?.exerciseId === exercise.id) setRest(null)
    toast.success('Упражнение убрано из тренировки', {
      description: exercise.name,
    })
  }

  const requestRemoveExercise = (exercise: WorkoutExercise) => {
    if (exercise.sets.some((set) => set.done)) {
      setExerciseToRemove(exercise)
      return
    }
    void removeExercise(exercise)
  }

  const handleCancel = async () => {
    if (!workout) return
    const cancelled = await cancelWorkout(workout.id)
    if (!cancelled) return
    setRest(null)
    toast.success('Тренировка отменена', {
      description: 'Упражнения и подходы удалены',
    })
    void runSync()
  }

  return (
    <div className="screen-glow flex h-full min-h-0 flex-col">
      <PageHeader title={workout?.title ?? 'Тренировка'}>
        {workout ? (
          <div className="grid grid-cols-3 gap-1.75">
            <StatPill
              icon={<Timer size={14} />}
              value={formatClock(elapsed)}
              label="время"
            />
            <StatPill
              icon={<Dumbbell size={14} />}
              value={String(exercises.length)}
              label="упражнения"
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
          <div className="flex flex-col gap-2.5 px-4 pt-2 pb-6">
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
            {lastWorkout ? (
              <LastWorkoutCard workout={lastWorkout} />
            ) : null}
          </div>
        ) : (
          <div className="flex flex-col gap-2.5 px-4 pt-0.5 pb-6">
            <div className="flex items-baseline justify-between gap-2 px-0.5 pb-0.5">
              <span className="eyebrow">Упражнения</span>
              <span className="text-[12px] text-subtle">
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
                onRemoveSet={(setId) => void removeSet(setId)}
                onRemove={() => requestRemoveExercise(exercise)}
                onAddRest={() => addRest(exercise.id)}
              />
            ))}

            {exercises.length === 0 ? (
              <Card className="py-6">
                <p className="text-center text-[13.5px] text-subtle">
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
                onClick={() => requestFinish()}
              >
                <Check size={18} strokeWidth={3} />
                Завершить тренировку
              </Button>
              <Button
                variant="ghost"
                size="lg"
                className="w-full text-danger hover:text-danger"
                onClick={() => setCancelOpen(true)}
              >
                <X size={17} />
                Отменить тренировку
              </Button>
              <p className="text-center text-[12px] text-subtle">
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

        {groupedExercises.length > 0 ? (
          <div className="flex flex-col gap-4">
            {groupedExercises.map((section) => (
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
                        added={addedIds.has(exercise.id)}
                        hint={
                          lastPerformances[exercise.id]?.topSet
                        }
                        hintRelative={
                          lastPerformances[exercise.id]?.relative
                        }
                        hintTone={lastPerformances[exercise.id]?.tone}
                        onClick={() => addExercise(exercise)}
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
            description="Попробуй другое название или сбрось фильтр по группе мышц."
          />
        )}
      </BottomSheet>

      <ConfirmDialog
        open={finishOpen}
        onOpenChange={setFinishOpen}
        title="Завершить тренировку?"
        description={`В тренировке ${exercises.length} упражнений, отмечено ${doneSets} из ${totalSets} подходов.`}
        confirmLabel="Завершить"
        onConfirm={handleFinish}
      />

      <ConfirmDialog
        open={exerciseToRemove !== null}
        onOpenChange={(open) => {
          if (!open) setExerciseToRemove(null)
        }}
        title="Удалить упражнение?"
        description={
          exerciseToRemove
            ? `«${exerciseToRemove.name}» и его выполненные подходы будут удалены из активной тренировки.`
            : undefined
        }
        confirmLabel="Удалить"
        tone="danger"
        onConfirm={async () => {
          if (!exerciseToRemove) return
          await removeExercise(exerciseToRemove)
        }}
      />

      <ConfirmDialog
        open={cancelOpen}
        onOpenChange={setCancelOpen}
        title="Отменить тренировку?"
        description="Все упражнения и подходы будут удалены без сохранения в историю."
        confirmLabel="Отменить тренировку"
        tone="danger"
        onConfirm={handleCancel}
      />
    </div>
  )
}
