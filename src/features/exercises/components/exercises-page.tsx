import { useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import {
  Check,
  Dumbbell,
  Pencil,
  Plus,
  Tags,
  Trash2,
} from 'lucide-react'
import { toast } from 'sonner'
import {
  Badge,
  BottomSheet,
  Button,
  Card,
  Chip,
  ConfirmDialog,
  EmptyState,
  ExerciseRow,
  IconButton,
  Input,
  Label,
  PageHeader,
  SearchField,
  SectionHead,
} from '@/components'
import {
  addExerciseToWorkout,
  createExercise,
  createMuscleGroup,
  deleteExercise,
  deleteMuscleGroup,
  getActiveWorkout,
  getExerciseBestResult,
  getExercisePerformanceHistory,
  getLastExercisePerformance,
  listExercises,
  listLastPerformances,
  listMuscleGroups,
  renameMuscleGroup,
  updateExercise,
} from '@/lib/db/repositories'
import {
  UNGROUPED_GROUP_ID,
  exerciseLoadTypeLabel,
} from '@/lib/db/schema'
import {
  formatClock,
  formatShortDate,
  formatWeight,
} from '@/lib/format'
import type {
  Exercise,
  ExercisePerformanceHint,
  MuscleGroupRecord,
} from '@/types'
import {
  exerciseFormSchema,
  type ExerciseForm,
} from '../schemas/exercise-form'
import { ExerciseHistoryChart } from './exercise-history-chart'

const EMPTY_PERFORMANCES: Record<string, ExercisePerformanceHint> = {}

const DEFAULT_FORM: ExerciseForm = {
  name: '',
  muscleGroupId: UNGROUPED_GROUP_ID,
  loadType: 'weighted',
  comment: '',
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
  const lastPerformances = useLiveQuery(
    () => listLastPerformances(exercises.map((exercise) => exercise.id)),
    [exercises],
    EMPTY_PERFORMANCES,
  )

  const [query, setQuery] = useState('')
  const [groupFilter, setGroupFilter] = useState<string | 'all'>('all')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [createOpen, setCreateOpen] = useState(false)
  const [editingExerciseId, setEditingExerciseId] = useState<
    string | null
  >(null)
  const [form, setForm] = useState<ExerciseForm>(DEFAULT_FORM)
  const [formError, setFormError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const [groupsOpen, setGroupsOpen] = useState(false)
  const [groupName, setGroupName] = useState('')
  const [editingGroupId, setEditingGroupId] = useState<string | null>(null)
  const [groupError, setGroupError] = useState<string | null>(null)
  const [groupToDelete, setGroupToDelete] = useState<{
    group: MuscleGroupRecord
    message: string
  } | null>(null)
  const [exerciseToDelete, setExerciseToDelete] =
    useState<Exercise | null>(null)

  const selected = exercises.find((exercise) => exercise.id === selectedId)
  const bestResult = useLiveQuery(
    () =>
      selectedId
        ? getExerciseBestResult(selectedId)
        : Promise.resolve(null),
    [selectedId],
    null,
  )
  const lastPerformance = useLiveQuery(
    () =>
      selectedId
        ? getLastExercisePerformance(selectedId)
        : Promise.resolve(null),
    [selectedId],
    null,
  )
  const performanceHistory = useLiveQuery(
    () =>
      selectedId
        ? getExercisePerformanceHistory(selectedId)
        : Promise.resolve(null),
    [selectedId],
    null,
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
        (exercise.comment ?? '').toLowerCase().includes(search) ||
        exercise.muscle.toLowerCase().includes(search) ||
        exerciseLoadTypeLabel(exercise.loadType)
          .toLowerCase()
          .includes(search)
      return matchesGroup && matchesQuery
    })
  }, [exercises, query, groupFilter])

  const groupSections = useMemo(() => {
    const groupById = new Map(groups.map((group) => [group.id, group]))
    const order = new Map(groups.map((group, index) => [group.id, index]))
    const sections = new Map<
      string,
      {
        id: string
        name: string
        items: Exercise[]
      }
    >()

    for (const exercise of filtered) {
      const group = groupById.get(exercise.muscleGroupId)
      const id = group?.id ?? exercise.muscleGroupId
      const name = group?.name ?? exercise.muscle
      const section = sections.get(id) ?? {
        id,
        name,
        items: [],
      }
      section.items.push(exercise)
      sections.set(id, section)
    }

    return [...sections.values()].sort(
      (left, right) =>
        (order.get(left.id) ?? 999) - (order.get(right.id) ?? 999),
    )
  }, [filtered, groups])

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
    const ungrouped = groups.find(
      (group) => group.id === UNGROUPED_GROUP_ID,
    )
    setEditingExerciseId(null)
    setForm({
      ...DEFAULT_FORM,
      muscleGroupId:
        ungrouped?.id ?? groups[0]?.id ?? UNGROUPED_GROUP_ID,
    })
    setFormError(null)
    setCreateOpen(true)
  }

  const openEdit = (exercise: Exercise) => {
    setSelectedId(null)
    setEditingExerciseId(exercise.id)
    setForm({
      name: exercise.name,
      muscleGroupId: exercise.muscleGroupId,
      loadType: exercise.loadType,
      comment: exercise.comment ?? '',
    })
    setFormError(null)
    setCreateOpen(true)
  }

  const handleSubmit = async () => {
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

    const input = {
      name: parsed.data.name,
      muscle: group.name,
      muscleGroupId: group.id,
      loadType: parsed.data.loadType,
      comment: parsed.data.comment?.trim() || null,
    }

    setSaving(true)
    try {
      if (editingExerciseId) {
        await updateExercise(editingExerciseId, input)
        setCreateOpen(false)
        setEditingExerciseId(null)
        setSelectedId(editingExerciseId)
        toast.success('Упражнение обновлено', {
          description: input.name,
        })
      } else {
        await createExercise(input)
        setCreateOpen(false)
        toast.success('Упражнение добавлено', {
          description: input.name,
        })
      }
    } catch (error) {
      setFormError(
        error instanceof Error ? error.message : 'Не удалось сохранить',
      )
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

  const handleDeleteGroup = (group: MuscleGroupRecord) => {
    const count = exercises.filter(
      (exercise) => exercise.muscleGroupId === group.id,
    ).length
    const message =
      count > 0
        ? `${phraseForGroup(group)} перейдут в «Без группы».`
        : `Группа «${group.name}» будет удалена.`
    setGroupToDelete({ group, message })
  }

  const confirmDeleteGroup = async () => {
    if (!groupToDelete) return
    const { group } = groupToDelete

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

  const hintFor = (exercise: Exercise): string =>
    lastPerformances[exercise.id]?.topSet ?? 'Ещё не выполнял'

  const handleDeleteExercise = async () => {
    if (!exerciseToDelete) return

    try {
      const result = await deleteExercise(exerciseToDelete.id)
      setSelectedId(null)
      toast.success('Упражнение удалено', {
        description: result.removedFromActiveWorkout
          ? `${exerciseToDelete.name} · убрано из активной тренировки`
          : exerciseToDelete.name,
      })
    } catch (error) {
      toast.error('Не удалось удалить упражнение', {
        description:
          error instanceof Error ? error.message : 'Неизвестная ошибка',
      })
    }
  }

  return (
    <div className="screen-glow flex h-full min-h-0 flex-col">
      <PageHeader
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
          {groupSections.length > 0 ? (
            <div className="flex flex-col gap-4">
              {groupSections.map((section) => (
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
                          hint={hintFor(exercise)}
                          hintRelative={
                            lastPerformances[exercise.id]?.relative
                          }
                          hintTone={lastPerformances[exercise.id]?.tone}
                          onClick={() => setSelectedId(exercise.id)}
                        />
                      ))}
                    </div>
                  </Card>
                </section>
              ))}
            </div>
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
                <p className="mt-0.5 text-[13px] text-subtle">
                  {selected.muscle} ·{' '}
                  {exerciseLoadTypeLabel(selected.loadType)}
                </p>
                {selected.comment ? (
                  <p className="mt-0.5 text-[12.5px] leading-relaxed text-muted-foreground">
                    {selected.comment}
                  </p>
                ) : null}
              </div>
              <div className="flex shrink-0 items-center gap-1">
                <IconButton
                  label="Редактировать упражнение"
                  variant="secondary"
                  size="icon-sm"
                  onClick={() => openEdit(selected)}
                >
                  <Pencil size={15} />
                </IconButton>
                <IconButton
                  label="Удалить упражнение"
                  variant="ghost"
                  size="icon-sm"
                  className="text-subtle hover:text-danger"
                  onClick={() => setExerciseToDelete(selected)}
                >
                  <Trash2 size={15} />
                </IconButton>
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
                      <span className="tabular w-6 shrink-0 text-center text-[12.5px] font-semibold text-subtle">
                        {index + 1}
                      </span>
                      <span className="tabular flex-1 text-[14px] font-semibold">
                        {selected.loadType === 'duration'
                          ? formatClock(set.reps)
                          : selected.loadType === 'bodyweight'
                            ? `${set.reps} повторений`
                            : `${formatWeight(set.weight)} кг × ${set.reps}`}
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
                  <p className="px-3.5 py-3 text-[13px] text-subtle">
                    Это упражнение ещё не входило в завершённую тренировку.
                  </p>
                )}
              </div>
            </Card>

            <Card className="gap-0 overflow-hidden p-0">
              <div className="px-3.5 pt-3 pb-2.5">
                <SectionHead
                  title="Лучший результат"
                  subtitle={
                    bestResult
                      ? bestResult.relative
                      : 'Пока нет результата'
                  }
                />
              </div>
              {bestResult ? (
                <div className="flex items-center gap-2.5 px-3.5 pb-3">
                  <span className="tabular text-[18.5px] font-bold tracking-[-0.02em]">
                    {bestResult.metric === 'weight'
                      ? `${formatWeight(bestResult.weight)} кг × ${bestResult.reps}`
                      : bestResult.metric === 'duration'
                        ? formatClock(bestResult.reps)
                        : `${bestResult.reps} повторений`}
                  </span>
                  <span className="ml-auto text-[12px] text-subtle">
                    {formatShortDate(bestResult.date)}
                  </span>
                </div>
              ) : (
                <p className="px-3.5 pb-3 text-[13px] text-subtle">
                  Заверши тренировку с этим упражнением, чтобы увидеть
                  лучший результат.
                </p>
              )}
            </Card>

            {performanceHistory ? (
              <ExerciseHistoryChart history={performanceHistory} />
            ) : null}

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
        onOpenChange={(open) => {
          setCreateOpen(open)
          if (!open) {
            setEditingExerciseId(null)
            setFormError(null)
          }
        }}
        title={
          editingExerciseId
            ? 'Редактировать упражнение'
            : 'Новое упражнение'
        }
        description={
          editingExerciseId
            ? 'Измени название, группу мышц или тип нагрузки'
            : 'Появится в библиотеке и в выборе упражнений'
        }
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
          <span className="text-[11px] font-semibold tracking-[0.08em] text-subtle uppercase">
            Тип нагрузки
          </span>
          <div className="flex gap-1.5">
            <Chip
              selected={form.loadType === 'bodyweight'}
              onClick={() => updateForm('loadType', 'bodyweight')}
            >
              Свой вес
            </Chip>
            <Chip
              selected={form.loadType === 'weighted'}
              onClick={() => updateForm('loadType', 'weighted')}
            >
              Дополнительный вес
            </Chip>
            <Chip
              selected={form.loadType === 'duration'}
              onClick={() => updateForm('loadType', 'duration')}
            >
              Длительность
            </Chip>
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="exercise-comment">
            Комментарий <span className="text-subtle">— необязательно</span>
          </Label>
          <Input
            id="exercise-comment"
            value={form.comment ?? ''}
            onChange={(event) =>
              updateForm('comment', event.target.value)
            }
            placeholder="Например, наклонная скамья"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <span className="text-[11px] font-semibold tracking-[0.08em] text-subtle uppercase">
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

        {formError ? (
          <p className="rounded-[10px] border border-danger/30 bg-danger/10 px-3 py-2 text-[13px] text-danger">
            {formError}
          </p>
        ) : null}

        <Button
          className="w-full"
          onClick={() => void handleSubmit()}
          disabled={saving || groups.length === 0}
        >
          {editingExerciseId ? <Check size={16} /> : <Plus size={16} />}
          {editingExerciseId
            ? 'Сохранить изменения'
            : 'Создать упражнение'}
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
          <p className="rounded-[10px] border border-danger/30 bg-danger/10 px-3 py-2 text-[13px] text-danger">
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
                  <span className="truncate text-[14.5px] font-semibold">
                    {group.name}
                  </span>
                  <span className="text-[12px] text-subtle">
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

        <p className="text-[12px] leading-relaxed text-subtle">
          При удалении группы её упражнения переходят в «Без группы».
          Исторические тренировки сохраняют прежние названия.
        </p>
      </BottomSheet>

      <ConfirmDialog
        open={groupToDelete !== null}
        onOpenChange={(open) => {
          if (!open) setGroupToDelete(null)
        }}
        title="Удалить группу?"
        description={groupToDelete?.message}
        confirmLabel="Удалить"
        tone="danger"
        onConfirm={confirmDeleteGroup}
      />

      <ConfirmDialog
        open={exerciseToDelete !== null}
        onOpenChange={(open) => {
          if (!open) setExerciseToDelete(null)
        }}
        title="Удалить упражнение?"
        description={
          exerciseToDelete
            ? `«${exerciseToDelete.name}» исчезнет из библиотеки и выбора. История тренировок и статистика сохранятся. Если оно добавлено в активную тренировку, оно будет убрано и оттуда.`
            : undefined
        }
        confirmLabel="Удалить"
        tone="danger"
        onConfirm={handleDeleteExercise}
      />
    </div>
  )
}
