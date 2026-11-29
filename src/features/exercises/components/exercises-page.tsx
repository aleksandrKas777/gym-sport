import { useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import {
  Check,
  Dumbbell,
  Pencil,
  Plus,
  Tags,
  Trash2,
  Trophy,
} from 'lucide-react'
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
  createMuscleGroup,
  deleteMuscleGroup,
  getActiveWorkout,
  getExerciseHistory,
  getLastExercisePerformance,
  listExercises,
  listLastPerformances,
  listMuscleGroups,
  listRecentExerciseIds,
  renameMuscleGroup,
} from '@/lib/db/repositories'
import { UNGROUPED_GROUP_ID } from '@/lib/db/schema'
import { formatWeight } from '@/lib/format'
import type {
  Exercise,
  ExercisePerformanceHint,
  MuscleGroupRecord,
} from '@/types'
import {
  exerciseFormSchema,
  type ExerciseForm,
} from '../schemas/exercise-form'

const EMPTY_PERFORMANCES: Record<string, ExercisePerformanceHint> = {}

const DEFAULT_FORM: ExerciseForm = {
  name: '',
  muscleGroupId: '',
  equipment: 'Штанга',
  defaultWeight: 20,
  defaultReps: 10,
}

const groupLabel = (count: number): string => {
  const mod10 = count % 10
  const mod100 = count % 100
  if (mod10 === 1 && mod100 !== 11) return `${count} упражнение`
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) {
    return `${count} упражнения`
  }
  return `${count} упражнений`
}

export const ExercisesPage = () => {
  const exercises = useLiveQuery(() => listExercises(), [], [])
  const groups = useLiveQuery(() => listMuscleGroups(), [], [])
  const recentIds = useLiveQuery(() => listRecentExerciseIds(6), [], [])
  const lastPerformances = useLiveQuery(
    () => listLastPerformances(exercises.map((exercise) => exercise.id)),
    [exercises],
    EMPTY_PERFORMANCES,
  )

  const [query, setQuery] = useState('')
  const [groupFilter, setGroupFilter] = useState<string | 'all'>('all')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [createOpen, setCreateOpen] = useState(false)
  const [form, setForm] = useState<ExerciseForm>(DEFAULT_FORM)
  const [formError, setFormError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const [groupsOpen, setGroupsOpen] = useState(false)
  const [groupName, setGroupName] = useState('')
  const [editingGroupId, setEditingGroupId] = useState<string | null>(null)
  const [groupError, setGroupError] = useState<string | null>(null)

  const selected = exercises.find((exercise) => exercise.id === selectedId)
  const history = useLiveQuery(
    () =>
      selectedId
        ? getExerciseHistory(selectedId)
        : Promise.resolve([]),
    [selectedId],
    [],
  )
  const lastPerformance = useLiveQuery(
    () =>
      selectedId
        ? getLastExercisePerformance(selectedId)
        : Promise.resolve(null),
    [selectedId],
    null,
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
      const matchesGroup =
        groupFilter === 'all' ||
        exercise.muscleGroupId === groupFilter
      const matchesQuery =
        !search ||
        exercise.name.toLowerCase().includes(search) ||
        exercise.equipment.toLowerCase().includes(search) ||
        exercise.muscle.toLowerCase().includes(search)
      return matchesGroup && matchesQuery
    })
  }, [exercises, query, groupFilter])

  const showRecent = groupFilter === 'all' && !query.trim()

  const phraseForGroup = (group: MuscleGroupRecord): string =>
    groupLabel(
      exercises.filter(
        (exercise) => exercise.muscleGroupId === group.id,
      ).length,
    )

  const updateForm = <K extends keyof ExerciseForm>(
    field: K,
    value: ExerciseForm[K],
  ) => {
    setForm((current) => ({ ...current, [field]: value }))
    setFormError(null)
  }

  const openCreate = () => {
    setForm({
      ...DEFAULT_FORM,
      muscleGroupId: groups[0]?.id ?? '',
    })
    setFormError(null)
    setCreateOpen(true)
  }

  const handleCreate = async () => {
    const parsed = exerciseFormSchema.safeParse(form)
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message ?? 'Проверь поля')
      return
    }

    const group = groups.find(
      (item) => item.id === parsed.data.muscleGroupId,
    )
    if (!group) {
      setFormError('Выбери существующую группу мышц')
      return
    }

    setSaving(true)
    try {
      await createExercise({
        name: parsed.data.name,
        muscle: group.name,
        muscleGroupId: group.id,
        equipment: parsed.data.equipment,
        defaultWeight: parsed.data.defaultWeight,
        defaultReps: parsed.data.defaultReps,
      })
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

  const resetGroupForm = () => {
    setGroupName('')
    setEditingGroupId(null)
    setGroupError(null)
  }

  const openGroups = () => {
    resetGroupForm()
    setGroupsOpen(true)
  }

  const startRename = (group: MuscleGroupRecord) => {
    setEditingGroupId(group.id)
    setGroupName(group.name)
    setGroupError(null)
  }

  const handleSaveGroup = async () => {
    try {
      if (editingGroupId) {
        await renameMuscleGroup(editingGroupId, groupName)
        toast.success('Группа переименована')
      } else {
        await createMuscleGroup(groupName)
        toast.success('Группа добавлена')
      }
      resetGroupForm()
    } catch (error) {
      setGroupError(
        error instanceof Error ? error.message : 'Не удалось сохранить',
      )
    }
  }

  const handleDeleteGroup = async (group: MuscleGroupRecord) => {
    const count = exercises.filter(
      (exercise) => exercise.muscleGroupId === group.id,
    ).length
    const message =
      count > 0
        ? `${phraseForGroup(group)} перейдут в «Без группы». Удалить группу?`
        : `Удалить группу «${group.name}»?`
    if (!window.confirm(message)) return

    try {
      await deleteMuscleGroup(group.id)
      if (groupFilter === group.id) setGroupFilter('all')
      if (editingGroupId === group.id) resetGroupForm()
      toast.success('Группа удалена')
    } catch (error) {
      setGroupError(
        error instanceof Error ? error.message : 'Не удалось удалить',
      )
    }
  }

  const hintFor = (exercise: Exercise): string | undefined => {
    const hint = lastPerformances[exercise.id]
    return hint ? `${hint.relative} · ${hint.topSet}` : undefined
  }

  return (
    <div className="screen-glow flex h-full min-h-0 flex-col">
      <PageHeader
        eyebrow="Библиотека"
        title="Упражнения"
        action={
          <div className="flex items-center gap-1.5">
            <IconButton
              label="Группы мышц"
              variant="secondary"
              size="icon"
              onClick={openGroups}
            >
              <Tags size={18} />
            </IconButton>
            <IconButton
              label="Создать упражнение"
              variant="secondary"
              size="icon"
              onClick={openCreate}
            >
              <Plus size={19} />
            </IconButton>
          </div>
        }
      >
        <SearchField value={query} onValueChange={setQuery} />
        <div className="no-scrollbar -mx-4 flex shrink-0 gap-1.5 overflow-x-auto px-4 pb-0.5">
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
          <Chip
            icon={<Plus size={12} />}
            onClick={openGroups}
            className="border-dashed"
          >
            Группы
          </Chip>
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
                      hint={hintFor(exercise)}
                      onClick={() => setSelectedId(exercise.id)}
                    />
                  ))}
                </div>
              </Card>
            </section>
          ) : null}

          <section className="flex flex-col gap-2">
            <SectionHead
              title={
                groupFilter === 'all'
                  ? 'Все упражнения'
                  : (groups.find((group) => group.id === groupFilter)
                      ?.name ?? 'Группа')
              }
              subtitle={`${filtered.length} из ${exercises.length}`}
            />
            {filtered.length > 0 ? (
              <Card className="gap-0 overflow-hidden p-0">
                <div className="divide-y divide-border">
                  {filtered.map((exercise) => (
                    <ExerciseRow
                      key={exercise.id}
                      exercise={exercise}
                      hint={hintFor(exercise)}
                      onClick={() => setSelectedId(exercise.id)}
                    />
                  ))}
                </div>
              </Card>
            ) : (
              <EmptyState
                icon={<Dumbbell size={20} />}
                title="Упражнений не найдено"
                description="Измени запрос, выбери другую группу или создай упражнение."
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
                  title="Последний раз"
                  subtitle={
                    lastPerformance
                      ? lastPerformance.relative
                      : 'Ещё не выполнял'
                  }
                />
              </div>
              <div className="divide-y divide-border">
                {lastPerformance ? (
                  lastPerformance.sets.map((set, index) => (
                    <div
                      key={`${set.weight}-${set.reps}-${index}`}
                      className="flex items-center gap-2.5 px-3.5 py-2.5"
                    >
                      <span className="tabular w-6 shrink-0 text-center text-[11px] font-semibold text-subtle">
                        {index + 1}
                      </span>
                      <span className="tabular flex-1 text-[12.5px] font-semibold">
                        {formatWeight(set.weight)} кг × {set.reps}
                      </span>
                      {set.done ? (
                        <Check
                          size={14}
                          className="text-primary"
                          strokeWidth={3}
                        />
                      ) : null}
                    </div>
                  ))
                ) : (
                  <p className="px-3.5 py-3 text-[11.5px] text-subtle">
                    Это упражнение ещё не входило в завершённую тренировку.
                  </p>
                )}
              </div>
            </Card>

            <Card className="gap-0 overflow-hidden p-0">
              <div className="px-3.5 pt-3 pb-2.5">
                <SectionHead
                  title="Лучшие результаты"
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
          {groups.length > 0 ? (
            <div className="flex flex-wrap gap-1.5">
              {groups.map((group) => (
                <Chip
                  key={group.id}
                  selected={form.muscleGroupId === group.id}
                  onClick={() =>
                    updateForm('muscleGroupId', group.id)
                  }
                >
                  {group.name}
                </Chip>
              ))}
            </div>
          ) : (
            <Button
              variant="secondary"
              size="sm"
              onClick={openGroups}
              className="w-fit"
            >
              <Tags size={14} />
              Создать группу
            </Button>
          )}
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
          disabled={saving || groups.length === 0}
        >
          <Plus size={16} />
          Создать упражнение
        </Button>
      </BottomSheet>

      <BottomSheet
        open={groupsOpen}
        onOpenChange={(open) => {
          setGroupsOpen(open)
          if (!open) resetGroupForm()
        }}
        title="Группы мышц"
        description="Группы используются в библиотеке и статистике"
      >
        <div className="flex items-end gap-2">
          <div className="flex min-w-0 flex-1 flex-col gap-1.5">
            <Label htmlFor="muscle-group-name">Название группы</Label>
            <Input
              id="muscle-group-name"
              value={groupName}
              onChange={(event) => {
                setGroupName(event.target.value)
                setGroupError(null)
              }}
              placeholder="Например, Кардио"
            />
          </div>
          <Button
            onClick={() => void handleSaveGroup()}
            disabled={!groupName.trim()}
          >
            {editingGroupId ? <Check size={15} /> : <Plus size={15} />}
            {editingGroupId ? 'Сохранить' : 'Добавить'}
          </Button>
        </div>

        {editingGroupId ? (
          <Button variant="ghost" size="sm" onClick={resetGroupForm}>
            Отменить переименование
          </Button>
        ) : null}

        {groupError ? (
          <p className="rounded-[10px] border border-danger/30 bg-danger/10 px-3 py-2 text-[11.5px] text-danger">
            {groupError}
          </p>
        ) : null}

        <Card className="gap-0 overflow-hidden p-0">
          <div className="divide-y divide-border">
            {groups.map((group) => (
              <div
                key={group.id}
                className="flex items-center gap-2.5 px-3.5 py-2.5"
              >
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="truncate text-[13px] font-semibold">
                    {group.name}
                  </span>
                  <span className="text-[10.5px] text-subtle">
                    {phraseForGroup(group)}
                  </span>
                </span>
                {group.id === UNGROUPED_GROUP_ID ? (
                  <Badge variant="outline">служебная</Badge>
                ) : (
                  <div className="flex items-center gap-1">
                    <IconButton
                      label={`Переименовать группу ${group.name}`}
                      variant="ghost"
                      size="icon-sm"
                      onClick={() => startRename(group)}
                    >
                      <Pencil size={14} />
                    </IconButton>
                    <IconButton
                      label={`Удалить группу ${group.name}`}
                      variant="ghost"
                      size="icon-sm"
                      className="text-danger hover:text-danger"
                      onClick={() => void handleDeleteGroup(group)}
                    >
                      <Trash2 size={14} />
                    </IconButton>
                  </div>
                )}
              </div>
            ))}
          </div>
        </Card>

        <p className="text-[10.5px] leading-relaxed text-subtle">
          При удалении группы её упражнения переходят в «Без группы».
          Исторические тренировки сохраняют прежние названия.
        </p>
      </BottomSheet>
    </div>
  )
}
