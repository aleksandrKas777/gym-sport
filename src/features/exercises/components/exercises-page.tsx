import { useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Dumbbell, Plus, Trophy } from 'lucide-react'
import { toast } from 'sonner'
import {
  Badge,
  BottomSheet,
  Button,
  Card,
  Chip,
  EmptyState,
  ExerciseRow,
  IconButton,
  Input,
  Label,
  NumberStepper,
  PageHeader,
  SearchField,
  SectionHead,
} from '@/components'
import {
  addExerciseToWorkout,
  createExercise,
  getActiveWorkout,
  getExerciseHistory,
  listExercises,
  listRecentExerciseIds,
} from '@/lib/db/repositories'
import { MUSCLE_GROUPS } from '@/lib/db/schema'
import { formatWeight } from '@/lib/format'
import type { Exercise, MuscleGroup } from '@/types'
import {
  exerciseFormSchema,
  type ExerciseForm,
} from '../schemas/exercise-form'

const DEFAULT_FORM: ExerciseForm = {
  name: '',
  muscle: 'Грудь',
  equipment: 'Штанга',
  defaultWeight: 20,
  defaultReps: 10,
}

export const ExercisesPage = () => {
  const exercises = useLiveQuery(() => listExercises(), [], [])
  const recentIds = useLiveQuery(() => listRecentExerciseIds(6), [], [])
  const [query, setQuery] = useState('')
  const [muscle, setMuscle] = useState<MuscleGroup | 'Все'>('Все')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [createOpen, setCreateOpen] = useState(false)
  const [form, setForm] = useState<ExerciseForm>(DEFAULT_FORM)
  const [formError, setFormError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const selected = exercises.find((exercise) => exercise.id === selectedId)
  const history = useLiveQuery(
    () =>
      selectedId
        ? getExerciseHistory(selectedId)
        : Promise.resolve([]),
    [selectedId],
    [],
  )

  const recent = useMemo(
    () =>
      recentIds
        .map((id) => exercises.find((exercise) => exercise.id === id))
        .filter((exercise): exercise is Exercise => Boolean(exercise)),
    [recentIds, exercises],
  )

  const filtered = useMemo(() => {
    const search = query.trim().toLowerCase()
    return exercises.filter((exercise) => {
      const matchesMuscle = muscle === 'Все' || exercise.muscle === muscle
      const matchesQuery =
        !search ||
        exercise.name.toLowerCase().includes(search) ||
        exercise.equipment.toLowerCase().includes(search)
      return matchesMuscle && matchesQuery
    })
  }, [exercises, query, muscle])

  const showRecent = muscle === 'Все' && !query.trim()

  const updateForm = <K extends keyof ExerciseForm>(
    field: K,
    value: ExerciseForm[K],
  ) => {
    setForm((current) => ({ ...current, [field]: value }))
    setFormError(null)
  }

  const openCreate = () => {
    setForm(DEFAULT_FORM)
    setFormError(null)
    setCreateOpen(true)
  }

  const handleCreate = async () => {
    const parsed = exerciseFormSchema.safeParse(form)
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message ?? 'Проверь поля')
      return
    }

    setSaving(true)
    try {
      await createExercise(parsed.data)
      setCreateOpen(false)
      toast.success('Упражнение добавлено', {
        description: parsed.data.name,
      })
    } finally {
      setSaving(false)
    }
  }

  const handleAddToWorkout = async (exercise: Exercise) => {
    const workout = await getActiveWorkout()
    if (!workout) {
      toast.info('Сначала начни тренировку', {
        description: 'Открой вкладку «Тренировка» и нажми «Начать».',
      })
      return
    }
    await addExerciseToWorkout(workout.id, exercise)
    setSelectedId(null)
    toast.success('Упражнение добавлено в тренировку', {
      description: exercise.name,
    })
  }

  return (
    <div className="screen-glow flex h-full min-h-0 flex-col">
      <PageHeader
        eyebrow="Библиотека"
        title="Упражнения"
        action={
          <IconButton
            label="Создать упражнение"
            variant="secondary"
            size="icon"
            onClick={openCreate}
          >
            <Plus size={19} />
          </IconButton>
        }
      >
        <SearchField value={query} onValueChange={setQuery} />
        <div className="no-scrollbar -mx-4 flex shrink-0 gap-1.5 overflow-x-auto px-4 pb-0.5">
          <Chip selected={muscle === 'Все'} onClick={() => setMuscle('Все')}>
            Все
          </Chip>
          {MUSCLE_GROUPS.map((group) => (
            <Chip
              key={group}
              selected={muscle === group}
              onClick={() => setMuscle(group)}
            >
              {group}
            </Chip>
          ))}
        </div>
      </PageHeader>

      <div className="scroll-y min-h-0 flex-1">
        <div className="flex flex-col gap-4 px-4 pt-1.5 pb-6">
          {showRecent && recent.length > 0 ? (
            <section className="flex flex-col gap-2">
              <SectionHead
                title="Недавние"
                subtitle={`${recent.length} упражнений`}
              />
              <Card className="gap-0 overflow-hidden p-0">
                <div className="divide-y divide-border">
                  {recent.map((exercise) => (
                    <ExerciseRow
                      key={exercise.id}
                      exercise={exercise}
                      onClick={() => setSelectedId(exercise.id)}
                    />
                  ))}
                </div>
              </Card>
            </section>
          ) : null}

          <section className="flex flex-col gap-2">
            <SectionHead
              title={muscle === 'Все' ? 'Все упражнения' : muscle}
              subtitle={`${filtered.length} из ${exercises.length}`}
            />
            {filtered.length > 0 ? (
              <Card className="gap-0 overflow-hidden p-0">
                <div className="divide-y divide-border">
                  {filtered.map((exercise) => (
                    <ExerciseRow
                      key={exercise.id}
                      exercise={exercise}
                      onClick={() => setSelectedId(exercise.id)}
                    />
                  ))}
                </div>
              </Card>
            ) : (
              <EmptyState
                icon={<Dumbbell size={20} />}
                title="Упражнений не найдено"
                description="Измени запрос или создай новое упражнение в библиотеке."
                action={
                  <Button
                    size="sm"
                    variant="secondary"
                    className="gap-1.5"
                    onClick={openCreate}
                  >
                    <Plus size={14} />
                    Создать упражнение
                  </Button>
                }
              />
            )}
          </section>
        </div>
      </div>

      <BottomSheet
        open={Boolean(selected)}
        onOpenChange={(open) => {
          if (!open) setSelectedId(null)
        }}
        title="Упражнение"
      >
        {selected ? (
          <>
            <div className="flex items-center gap-3">
              <span className="grid size-11.5 shrink-0 place-items-center rounded-[13px] border border-primary/35 bg-primary/12 text-primary">
                <Dumbbell size={22} />
              </span>
              <div className="min-w-0 flex-1">
                <h3 className="truncate text-base font-semibold">
                  {selected.name}
                </h3>
                <p className="mt-0.5 text-[11.5px] text-subtle">
                  {selected.muscle} · {selected.equipment}
                </p>
              </div>
              {selected.isRecord ? (
                <Badge variant="accent" className="gap-1">
                  <Trophy size={11} />
                  Рекорд
                </Badge>
              ) : null}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="flex flex-col gap-0.75 rounded-[14px] border border-border bg-secondary px-3 py-2.75">
                <span className="text-[9px] font-semibold tracking-[0.07em] text-subtle uppercase">
                  Рабочий вес
                </span>
                <span className="tabular text-sm font-semibold">
                  {selected.defaultWeight > 0
                    ? `${formatWeight(selected.defaultWeight)} кг`
                    : 'Свой вес'}
                </span>
              </div>
              <div className="flex flex-col gap-0.75 rounded-[14px] border border-border bg-secondary px-3 py-2.75">
                <span className="text-[9px] font-semibold tracking-[0.07em] text-subtle uppercase">
                  Повторений
                </span>
                <span className="tabular text-sm font-semibold">
                  × {selected.defaultReps}
                </span>
              </div>
            </div>

            <Card className="gap-0 overflow-hidden p-0">
              <div className="px-3.5 pt-3 pb-2.5">
                <SectionHead
                  title="Последние результаты"
                  subtitle="Из истории тренировок"
                />
              </div>
              <div className="divide-y divide-border">
                {history.length > 0 ? (
                  history.map((entry) => (
                    <div
                      key={`${entry.date}-${entry.value}`}
                      className="flex items-center gap-2.5 px-3.5 py-2.5"
                    >
                      <span className="tabular w-12 shrink-0 text-[11px] text-subtle">
                        {entry.date}
                      </span>
                      <span className="tabular flex-1 text-[12.5px] font-semibold">
                        {entry.value}
                      </span>
                      {entry.tone === 'accent' ? (
                        <Badge variant="accent">Лучший</Badge>
                      ) : null}
                    </div>
                  ))
                ) : (
                  <p className="px-3.5 py-3 text-[11.5px] text-subtle">
                    Пока нет выполненных подходов с этим упражнением.
                  </p>
                )}
              </div>
            </Card>

            <Button
              className="w-full"
              onClick={() => void handleAddToWorkout(selected)}
            >
              <Plus size={16} />
              Добавить в тренировку
            </Button>
          </>
        ) : null}
      </BottomSheet>

      <BottomSheet
        open={createOpen}
        onOpenChange={setCreateOpen}
        title="Новое упражнение"
        description="Появится в библиотеке и в выборе упражнений"
      >
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="exercise-name">Название</Label>
          <Input
            id="exercise-name"
            value={form.name}
            onChange={(event) => updateForm('name', event.target.value)}
            placeholder="Например, жим гантелей"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="exercise-equipment">Инвентарь</Label>
          <Input
            id="exercise-equipment"
            value={form.equipment}
            onChange={(event) =>
              updateForm('equipment', event.target.value)
            }
            placeholder="Штанга, гантели, блок…"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <span className="text-[9.5px] font-semibold tracking-[0.08em] text-subtle uppercase">
            Группа мышц
          </span>
          <div className="flex flex-wrap gap-1.5">
            {MUSCLE_GROUPS.map((group) => (
              <Chip
                key={group}
                selected={form.muscle === group}
                onClick={() => updateForm('muscle', group)}
              >
                {group}
              </Chip>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div className="flex flex-col gap-1.5">
            <span className="text-[9.5px] font-semibold tracking-[0.08em] text-subtle uppercase">
              Вес, кг
            </span>
            <NumberStepper
              value={form.defaultWeight}
              onChange={(value) => updateForm('defaultWeight', value)}
              step={2.5}
              max={500}
              format={formatWeight}
              unit="кг"
              label="вес"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <span className="text-[9.5px] font-semibold tracking-[0.08em] text-subtle uppercase">
              Повторы
            </span>
            <NumberStepper
              value={form.defaultReps}
              onChange={(value) => updateForm('defaultReps', value)}
              min={1}
              max={200}
              unit="раз"
              label="повторы"
            />
          </div>
        </div>

        {formError ? (
          <p className="rounded-[10px] border border-danger/30 bg-danger/10 px-3 py-2 text-[11.5px] text-danger">
            {formError}
          </p>
        ) : null}

        <Button
          className="w-full"
          onClick={() => void handleCreate()}
          disabled={saving}
        >
          <Plus size={16} />
          Создать упражнение
        </Button>
      </BottomSheet>
    </div>
  )
}
