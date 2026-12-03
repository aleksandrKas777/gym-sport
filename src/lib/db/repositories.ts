import {
  formatClock,
  formatRelativeDate,
  formatShortDate,
  formatWeight,
} from '@/lib/format'
import {
  currentPlainDate,
  dayKey,
  daysBetween,
  instantFrom,
  monthStartIso,
  nextMonthStartIso,
  nowIso,
  plainDateFromInstant,
  plainDateFromKey,
  startOfDayIso,
} from '@/lib/datetime'
import type {
  Exercise,
  ExerciseBestResult,
  ExerciseHistoryRange,
  ExerciseLoadType,
  ExercisePerformanceHint,
  ExercisePerformanceHistory,
  ExerciseRecord,
  EntityRecord,
  LastExercisePerformance,
  LastWorkoutSummary,
  MuscleGroupRecord,
  OutboxItem,
  SyncEntity,
  WorkoutCalendarDay,
  WorkoutDetails,
  WorkoutExercise,
  WorkoutExerciseRecord,
  WorkoutHistoryItem,
  WorkoutRecord,
  WorkoutSet,
  WorkoutSetRecord,
} from '@/types'
import { db } from './db'
import {
  UNGROUPED_GROUP_ID,
  UNGROUPED_GROUP_NAME,
} from './schema'

const now = () => nowIso()

const baseMeta = () => ({
  createdAt: now(),
  updatedAt: now(),
  deletedAt: null,
  rev: 0,
})

const queueChange = async (
  entity: SyncEntity,
  entityId: string,
): Promise<void> => {
  await db.outbox.put({
    key: `${entity}:${entityId}`,
    entity,
    entityId,
    createdAt: now(),
    attempts: 0,
  })
}

const toSetView = (set: WorkoutSetRecord): WorkoutSet => ({
  id: set.id,
  weight: set.weight,
  reps: set.reps,
  done: set.done,
  previous: set.previous ?? undefined,
})

const metricForLoadType = (
  loadType: ExerciseLoadType | undefined,
): ExercisePerformanceHistory['metric'] =>
  loadType === 'duration'
    ? 'duration'
    : loadType === 'bodyweight'
      ? 'reps'
      : 'weight'

const setValueLabel = (
  loadType: ExerciseLoadType | undefined,
  set: { weight: number; reps: number },
): string => {
  if (loadType === 'duration') return formatClock(set.reps)
  if (loadType === 'bodyweight') return `${set.reps} повторений`
  return `${formatWeight(set.weight)} кг × ${set.reps}`
}

const performanceTone = (
  startedAt: string,
): ExercisePerformanceHint['tone'] => {
  const days = daysBetween(
    plainDateFromInstant(startedAt),
    currentPlainDate(),
  )
  if (days < 7) return 'fresh'
  if (days < 21) return 'recent'
  if (days < 30) return 'stale'
  return 'muted'
}

const toExerciseView = (
  record: WorkoutExerciseRecord,
  sets: WorkoutSetRecord[],
  exercise?: ExerciseRecord,
): WorkoutExercise => {
  const activeSets = sets.filter((set) => set.deletedAt === null)
  const loadType =
    exercise?.loadType ??
    (activeSets.some((set) => set.weight > 0)
      ? 'weighted'
      : 'bodyweight')

  return {
    id: record.id,
    exerciseId: record.exerciseId,
    name: record.name,
    muscle: record.muscle,
    loadType,
    comment: exercise?.comment ?? undefined,
    sets: activeSets
      .sort((left, right) => left.position - right.position)
      .map(toSetView),
  }
}

export const listExercises = async (): Promise<Exercise[]> => {
  const records = await db.exercises
    .filter((record) => record.deletedAt === null)
    .toArray()
  return records.sort((left, right) => left.name.localeCompare(right.name, 'ru'))
}

export const listMuscleGroups = async (): Promise<MuscleGroupRecord[]> => {
  const records = await db.muscleGroups
    .filter((record) => record.deletedAt === null)
    .toArray()
  return records.sort(
    (left, right) =>
      left.position - right.position ||
      left.name.localeCompare(right.name, 'ru'),
  )
}

const ensureUngroupedGroup = async (): Promise<MuscleGroupRecord> => {
  const existing = await db.muscleGroups.get(UNGROUPED_GROUP_ID)
  if (existing && existing.deletedAt === null) return existing

  const timestamp = now()
  const record: MuscleGroupRecord = {
    id: UNGROUPED_GROUP_ID,
    name: UNGROUPED_GROUP_NAME,
    position: 999,
    createdAt: timestamp,
    updatedAt: timestamp,
    deletedAt: null,
    rev: 0,
  }

  await db.transaction('rw', db.muscleGroups, db.outbox, async () => {
    await db.muscleGroups.put(record)
    await queueChange('muscleGroups', record.id)
  })

  return record
}

const assertUniqueGroupName = async (
  name: string,
  exceptId?: string,
): Promise<void> => {
  const groups = await db.muscleGroups
    .filter((record) => record.deletedAt === null)
    .toArray()
  const normalized = name.toLocaleLowerCase('ru-RU')
  const duplicate = groups.find(
    (group) =>
      group.id !== exceptId &&
      group.name.toLocaleLowerCase('ru-RU') === normalized,
  )
  if (duplicate) {
    throw new Error('Группа с таким названием уже существует')
  }
}

export const createMuscleGroup = async (
  name: string,
): Promise<MuscleGroupRecord> => {
  const trimmed = name.trim()
  if (!trimmed) throw new Error('Название группы не может быть пустым')
  await assertUniqueGroupName(trimmed)

  const groups = await db.muscleGroups.toArray()
  const position =
    groups.reduce((max, group) => Math.max(max, group.position), 0) + 1
  const timestamp = now()
  const record: MuscleGroupRecord = {
    id: crypto.randomUUID(),
    name: trimmed,
    position,
    createdAt: timestamp,
    updatedAt: timestamp,
    deletedAt: null,
    rev: 0,
  }

  await db.transaction('rw', db.muscleGroups, db.outbox, async () => {
    await db.muscleGroups.put(record)
    await queueChange('muscleGroups', record.id)
  })

  return record
}

export const renameMuscleGroup = async (
  id: string,
  name: string,
): Promise<void> => {
  if (id === UNGROUPED_GROUP_ID) {
    throw new Error('Группу «Без группы» нельзя переименовать')
  }

  const trimmed = name.trim()
  if (!trimmed) throw new Error('Название группы не может быть пустым')
  await assertUniqueGroupName(trimmed, id)

  const group = await db.muscleGroups.get(id)
  if (!group || group.deletedAt !== null) {
    throw new Error('Группа не найдена')
  }

  const timestamp = now()
  const exercises = await db.exercises
    .where('muscleGroupId')
    .equals(id)
    .toArray()

  await db.transaction(
    'rw',
    db.muscleGroups,
    db.exercises,
    db.outbox,
    async () => {
      await db.muscleGroups.put({
        ...group,
        name: trimmed,
        updatedAt: timestamp,
      })
      await queueChange('muscleGroups', id)

      if (exercises.length > 0) {
        await db.exercises.bulkPut(
          exercises.map((exercise) => ({
            ...exercise,
            muscle: trimmed,
            updatedAt: timestamp,
          })),
        )
        await Promise.all(
          exercises.map((exercise) =>
            queueChange('exercises', exercise.id),
          ),
        )
      }
    },
  )
}

export const deleteMuscleGroup = async (id: string): Promise<number> => {
  if (id === UNGROUPED_GROUP_ID) {
    throw new Error('Группу «Без группы» нельзя удалить')
  }

  const group = await db.muscleGroups.get(id)
  if (!group || group.deletedAt !== null) return 0

  const fallback = await ensureUngroupedGroup()
  const exercises = await db.exercises
    .where('muscleGroupId')
    .equals(id)
    .toArray()
  const timestamp = now()

  await db.transaction(
    'rw',
    db.muscleGroups,
    db.exercises,
    db.outbox,
    async () => {
      await db.muscleGroups.put({
        ...group,
        deletedAt: timestamp,
        updatedAt: timestamp,
      })
      await queueChange('muscleGroups', id)

      if (exercises.length > 0) {
        await db.exercises.bulkPut(
          exercises.map((exercise) => ({
            ...exercise,
            muscle: fallback.name,
            muscleGroupId: fallback.id,
            updatedAt: timestamp,
          })),
        )
        await Promise.all(
          exercises.map((exercise) =>
            queueChange('exercises', exercise.id),
          ),
        )
      }
    },
  )

  return exercises.length
}

export const createExercise = async (
  input: Omit<Exercise, 'id'> & { id?: string },
): Promise<ExerciseRecord> => {
  const timestamp = now()
  const record: ExerciseRecord = {
    ...input,
    id: input.id ?? crypto.randomUUID(),
    createdAt: timestamp,
    updatedAt: timestamp,
    deletedAt: null,
    rev: 0,
  }

  await db.transaction('rw', db.exercises, db.outbox, async () => {
    await db.exercises.put(record)
    await queueChange('exercises', record.id)
  })

  return record
}

export const updateExercise = async (
  id: string,
  input: Pick<
    Exercise,
    'name' | 'muscle' | 'muscleGroupId' | 'loadType' | 'comment'
  >,
): Promise<ExerciseRecord> => {
  const record = await db.exercises.get(id)
  if (!record || record.deletedAt !== null) {
    throw new Error('Упражнение не найдено')
  }

  const timestamp = now()
  const next: ExerciseRecord = {
    ...record,
    ...input,
    updatedAt: timestamp,
  }

  const workoutExercises = (
    await db.workoutExercises
      .where('exerciseId')
      .equals(id)
      .toArray()
  ).filter((item) => item.deletedAt === null)

  await db.transaction(
    'rw',
    db.exercises,
    db.workoutExercises,
    db.outbox,
    async () => {
      await db.exercises.put(next)
      await queueChange('exercises', id)

      if (workoutExercises.length > 0) {
        await db.workoutExercises.bulkPut(
          workoutExercises.map((item) => ({
            ...item,
            name: next.name,
            muscle: next.muscle,
            updatedAt: timestamp,
          })),
        )
        await Promise.all(
          workoutExercises.map((item) =>
            queueChange('workoutExercises', item.id),
          ),
        )
      }
    },
  )

  return next
}

export const deleteExercise = async (
  id: string,
): Promise<{ removedFromActiveWorkout: boolean }> => {
  const exercise = await db.exercises.get(id)
  if (!exercise || exercise.deletedAt !== null) {
    return { removedFromActiveWorkout: false }
  }

  const timestamp = now()
  const activeWorkouts = await db.workouts
    .filter(
      (workout) =>
        workout.status === 'active' && workout.deletedAt === null,
    )
    .toArray()
  const activeWorkoutIds = new Set(
    activeWorkouts.map((workout) => workout.id),
  )
  const workoutExercises = (
    await db.workoutExercises.where('exerciseId').equals(id).toArray()
  ).filter(
    (item) =>
      item.deletedAt === null && activeWorkoutIds.has(item.workoutId),
  )
  const sets =
    workoutExercises.length > 0
      ? (
          await db.sets
            .where('workoutExerciseId')
            .anyOf(workoutExercises.map((item) => item.id))
            .toArray()
        ).filter((set) => set.deletedAt === null)
      : []

  await db.transaction(
    'rw',
    db.exercises,
    db.workoutExercises,
    db.sets,
    db.outbox,
    async () => {
      await db.exercises.put({
        ...exercise,
        deletedAt: timestamp,
        updatedAt: timestamp,
      })
      await queueChange('exercises', id)

      if (workoutExercises.length > 0) {
        await db.workoutExercises.bulkPut(
          workoutExercises.map((item) => ({
            ...item,
            deletedAt: timestamp,
            updatedAt: timestamp,
          })),
        )
        await Promise.all(
          workoutExercises.map((item) =>
            queueChange('workoutExercises', item.id),
          ),
        )
      }

      if (sets.length > 0) {
        await db.sets.bulkPut(
          sets.map((set) => ({
            ...set,
            deletedAt: timestamp,
            updatedAt: timestamp,
          })),
        )
        await Promise.all(
          sets.map((set) => queueChange('sets', set.id)),
        )
      }
    },
  )

  return { removedFromActiveWorkout: workoutExercises.length > 0 }
}

export const getActiveWorkout = async (): Promise<WorkoutRecord | null> => {
  const workout = await db.workouts
    .filter(
      (record) => record.status === 'active' && record.deletedAt === null,
    )
    .first()
  return workout ?? null
}

export const getLastWorkoutSummary =
  async (): Promise<LastWorkoutSummary | null> => {
    const workouts = await db.workouts
      .filter(
        (record) =>
          record.status === 'completed' && record.deletedAt === null,
      )
      .toArray()
    const last = workouts.sort((left, right) =>
      right.startedAt.localeCompare(left.startedAt),
    )[0]
    if (!last) return null

    const [exercises, totals] = await Promise.all([
      getWorkoutExercises(last.id),
      getWorkoutVolume(last.id),
    ])

    return {
      id: last.id,
      title: last.title,
      startedAt: last.startedAt,
      relative: formatRelativeDate(last.startedAt),
      durationSec: last.durationSec,
      doneSets: totals.doneSets,
      exercises,
    }
  }

export const listWorkoutHistory = async (): Promise<
  WorkoutHistoryItem[]
> => {
  const workouts = await db.workouts
    .filter(
      (record) =>
        record.status === 'completed' && record.deletedAt === null,
    )
    .toArray()
  if (workouts.length === 0) return []

  workouts.sort((left, right) =>
    right.startedAt.localeCompare(left.startedAt),
  )

  const workoutExercises = await db.workoutExercises
    .where('workoutId')
    .anyOf(workouts.map((workout) => workout.id))
    .toArray()
  const activeExercises = workoutExercises.filter(
    (record) => record.deletedAt === null,
  )
  const sets =
    activeExercises.length > 0
      ? await db.sets
          .where('workoutExerciseId')
          .anyOf(activeExercises.map((record) => record.id))
          .toArray()
      : []
  const activeSets = sets.filter((set) => set.deletedAt === null)

  return workouts.map((workout) => {
    const exercises = activeExercises
      .filter((record) => record.workoutId === workout.id)
      .sort((left, right) => left.position - right.position)
    const exerciseIds = new Set(exercises.map((record) => record.id))
    const doneSets = activeSets.filter(
      (set) => set.done && exerciseIds.has(set.workoutExerciseId),
    ).length

    return {
      id: workout.id,
      title: workout.title,
      startedAt: workout.startedAt,
      relative: formatRelativeDate(workout.startedAt),
      durationSec: workout.durationSec,
      exerciseCount: exercises.length,
      muscleGroups: [
        ...new Set(exercises.map((record) => record.muscle)),
      ],
      doneSets,
    }
  })
}

export const getWorkoutDetails = async (
  workoutId: string,
): Promise<WorkoutDetails | null> => {
  const workout = await db.workouts.get(workoutId)
  if (!workout || workout.deletedAt !== null) return null

  const [exercises, totals] = await Promise.all([
    getWorkoutExercises(workoutId),
    getWorkoutVolume(workoutId),
  ])

  return {
    id: workout.id,
    title: workout.title,
    startedAt: workout.startedAt,
    relative: formatRelativeDate(workout.startedAt),
    durationSec: workout.durationSec,
    exercises,
    doneSets: totals.doneSets,
    totalSets: totals.totalSets,
  }
}

export const getLatestWorkoutStartedAt = async (): Promise<
  string | null
> => {
  const workouts = await db.workouts
    .filter(
      (record) =>
        record.status === 'completed' && record.deletedAt === null,
    )
    .toArray()
  workouts.sort((left, right) =>
    right.startedAt.localeCompare(left.startedAt),
  )
  return workouts[0]?.startedAt ?? null
}

export const listWorkoutCalendar = async (
  month: Temporal.PlainYearMonth,
): Promise<WorkoutCalendarDay[]> => {
  const workouts = await db.workouts
    .where('startedAt')
    .between(
      monthStartIso(month),
      nextMonthStartIso(month),
      true,
      false,
    )
    .toArray()
  const counts = new Map<string, number>()

  for (const workout of workouts) {
    if (workout.deletedAt !== null || workout.status !== 'completed') {
      continue
    }
    const key = dayKey(workout.startedAt)
    counts.set(key, (counts.get(key) ?? 0) + 1)
  }

  return [...counts.entries()]
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([dateKey, count]) => ({ dateKey, count }))
}

export const listWorkoutDetailsByDay = async (
  dateKey: string,
): Promise<WorkoutDetails[]> => {
  const date = plainDateFromKey(dateKey)
  const from = startOfDayIso(date)
  const to = startOfDayIso(date.add({ days: 1 }))
  const workouts = await db.workouts
    .where('startedAt')
    .between(from, to, true, false)
    .toArray()
  const completed = workouts
    .filter(
      (workout) =>
        workout.status === 'completed' && workout.deletedAt === null,
    )
    .sort((left, right) =>
      right.startedAt.localeCompare(left.startedAt),
    )
  const details = await Promise.all(
    completed.map((workout) => getWorkoutDetails(workout.id)),
  )

  return details.filter(
    (detail): detail is WorkoutDetails => detail !== null,
  )
}

export const cancelWorkout = async (
  workoutId: string,
): Promise<boolean> => {
  const workout = await db.workouts.get(workoutId)
  if (!workout || workout.deletedAt !== null) return false
  if (workout.status !== 'active') {
    throw new Error('Тренировка уже завершена')
  }

  const timestamp = now()
  const workoutExercises = (
    await db.workoutExercises
      .where('workoutId')
      .equals(workoutId)
      .toArray()
  ).filter((record) => record.deletedAt === null)
  const sets =
    workoutExercises.length > 0
      ? (
          await db.sets
            .where('workoutExerciseId')
            .anyOf(workoutExercises.map((record) => record.id))
            .toArray()
        ).filter((set) => set.deletedAt === null)
      : []

  await db.transaction(
    'rw',
    db.workouts,
    db.workoutExercises,
    db.sets,
    db.outbox,
    async () => {
      await db.workouts.put({
        ...workout,
        deletedAt: timestamp,
        updatedAt: timestamp,
      })
      await queueChange('workouts', workoutId)

      if (workoutExercises.length > 0) {
        await db.workoutExercises.bulkPut(
          workoutExercises.map((record) => ({
            ...record,
            deletedAt: timestamp,
            updatedAt: timestamp,
          })),
        )
        await Promise.all(
          workoutExercises.map((record) =>
            queueChange('workoutExercises', record.id),
          ),
        )
      }

      if (sets.length > 0) {
        await db.sets.bulkPut(
          sets.map((set) => ({
            ...set,
            deletedAt: timestamp,
            updatedAt: timestamp,
          })),
        )
        await Promise.all(
          sets.map((set) => queueChange('sets', set.id)),
        )
      }
    },
  )

  return true
}

export const deleteWorkout = async (
  workoutId: string,
): Promise<boolean> => {
  const workout = await db.workouts.get(workoutId)
  if (!workout || workout.deletedAt !== null) return false
  if (workout.status === 'active') {
    throw new Error('Нельзя удалить активную тренировку')
  }

  const workoutExercises = await db.workoutExercises
    .where('workoutId')
    .equals(workoutId)
    .toArray()
  const activeExercises = workoutExercises.filter(
    (record) => record.deletedAt === null,
  )
  const sets =
    activeExercises.length > 0
      ? await db.sets
          .where('workoutExerciseId')
          .anyOf(activeExercises.map((record) => record.id))
          .toArray()
      : []
  const activeSets = sets.filter((set) => set.deletedAt === null)
  const timestamp = now()

  await db.transaction(
    'rw',
    db.workouts,
    db.workoutExercises,
    db.sets,
    db.outbox,
    async () => {
      await db.workouts.put({
        ...workout,
        deletedAt: timestamp,
        updatedAt: timestamp,
      })
      await queueChange('workouts', workoutId)

      if (activeExercises.length > 0) {
        await db.workoutExercises.bulkPut(
          activeExercises.map((record) => ({
            ...record,
            deletedAt: timestamp,
            updatedAt: timestamp,
          })),
        )
        await Promise.all(
          activeExercises.map((record) =>
            queueChange('workoutExercises', record.id),
          ),
        )
      }

      if (activeSets.length > 0) {
        await db.sets.bulkPut(
          activeSets.map((set) => ({
            ...set,
            deletedAt: timestamp,
            updatedAt: timestamp,
          })),
        )
        await Promise.all(
          activeSets.map((set) => queueChange('sets', set.id)),
        )
      }
    },
  )

  return true
}

export const startWorkout = async (
  title = 'Тренировка',
): Promise<WorkoutRecord> => {
  const existing = await getActiveWorkout()
  if (existing) return existing

  const timestamp = now()
  const record: WorkoutRecord = {
    id: crypto.randomUUID(),
    title,
    status: 'active',
    startedAt: timestamp,
    finishedAt: null,
    durationSec: 0,
    volumeKg: 0,
    ...baseMeta(),
  }

  await db.transaction('rw', db.workouts, db.outbox, async () => {
    await db.workouts.put(record)
    await queueChange('workouts', record.id)
  })

  return record
}

export const getWorkoutExercises = async (
  workoutId: string,
): Promise<WorkoutExercise[]> => {
  const records = await db.workoutExercises
    .where('workoutId')
    .equals(workoutId)
    .filter((record) => record.deletedAt === null)
    .toArray()

  if (records.length === 0) return []

  const [sets, exercises] = await Promise.all([
    db.sets
      .where('workoutExerciseId')
      .anyOf(records.map((record) => record.id))
      .toArray(),
    db.exercises
      .where('id')
      .anyOf(records.map((record) => record.exerciseId))
      .toArray(),
  ])
  const exerciseMap = new Map(
    exercises.map((exercise) => [exercise.id, exercise]),
  )

  return records
    .sort((left, right) => left.position - right.position)
    .map((record) =>
      toExerciseView(
        record,
        sets.filter((set) => set.workoutExerciseId === record.id),
        exerciseMap.get(record.exerciseId),
      ),
    )
}

export const listRecentExerciseIds = async (
  limit = 6,
): Promise<string[]> => {
  const workouts = await db.workouts
    .filter(
      (record) =>
        record.status === 'completed' && record.deletedAt === null,
    )
    .toArray()
  workouts.sort((left, right) =>
    right.startedAt.localeCompare(left.startedAt),
  )

  const recent: string[] = []
  for (const workout of workouts) {
    const exercises = await db.workoutExercises
      .where('workoutId')
      .equals(workout.id)
      .toArray()
    for (const exercise of exercises) {
      if (
        exercise.deletedAt === null &&
        !recent.includes(exercise.exerciseId)
      ) {
        recent.push(exercise.exerciseId)
      }
    }
    if (recent.length >= limit) break
  }

  return recent.slice(0, limit)
}

export const getLastExercisePerformance = async (
  exerciseId: string,
): Promise<LastExercisePerformance | null> => {
  const records = await db.workoutExercises
    .where('exerciseId')
    .equals(exerciseId)
    .toArray()
  const active = records.filter((record) => record.deletedAt === null)
  if (active.length === 0) return null

  const workouts = await db.workouts
    .where('id')
    .anyOf(active.map((record) => record.workoutId))
    .toArray()
  const completed = workouts
    .filter(
      (workout) =>
        workout.status === 'completed' && workout.deletedAt === null,
    )
    .sort((left, right) =>
      right.startedAt.localeCompare(left.startedAt),
    )

  for (const workout of completed) {
    const candidates = active
      .filter((record) => record.workoutId === workout.id)
      .sort((left, right) => left.position - right.position)

    for (const candidate of candidates) {
      const sets = await db.sets
        .where('workoutExerciseId')
        .equals(candidate.id)
        .toArray()
      const sorted = sets
        .filter((set) => set.deletedAt === null)
        .sort((left, right) => left.position - right.position)
      const done = sorted.filter((set) => set.done)
      const display = done.length > 0 ? done : sorted
      if (display.length === 0) continue

      return {
        workoutId: workout.id,
        startedAt: workout.startedAt,
        relative: formatRelativeDate(workout.startedAt),
        sets: display.map((set) => ({
          weight: set.weight,
          reps: set.reps,
          done: set.done,
        })),
      }
    }
  }

  return null
}

export const listLastPerformances = async (
  exerciseIds: string[],
): Promise<Record<string, ExercisePerformanceHint>> => {
  if (exerciseIds.length === 0) return {}

  const [entries, exercises] = await Promise.all([
    Promise.all(
      exerciseIds.map(async (id) => ({
        id,
        performance: await getLastExercisePerformance(id),
      })),
    ),
    db.exercises.where('id').anyOf(exerciseIds).toArray(),
  ])
  const exerciseMap = new Map(
    exercises.map((exercise) => [exercise.id, exercise]),
  )

  const result: Record<string, ExercisePerformanceHint> = {}
  for (const entry of entries) {
    if (!entry.performance) continue
    const loadType = exerciseMap.get(entry.id)?.loadType
    const top = [...entry.performance.sets].sort((left, right) =>
      loadType === 'weighted'
        ? right.weight - left.weight || right.reps - left.reps
        : right.reps - left.reps || right.weight - left.weight,
    )[0]
    if (!top) continue
    result[entry.id] = {
      relative: entry.performance.relative,
      topSet: setValueLabel(loadType, top),
      tone: performanceTone(entry.performance.startedAt),
    }
  }

  return result
}

export const getExercisePerformanceHistory = async (
  exerciseId: string,
  range?: ExerciseHistoryRange,
): Promise<ExercisePerformanceHistory> => {
  const [exercise, records] = await Promise.all([
    db.exercises.get(exerciseId),
    db.workoutExercises
      .where('exerciseId')
      .equals(exerciseId)
      .toArray(),
  ])
  const metric = metricForLoadType(exercise?.loadType)
  const active = records.filter((record) => record.deletedAt === null)
  if (active.length === 0) {
    return { metric, points: [] }
  }

  const fromIso = range?.from ? startOfDayIso(range.from) : null
  const toIso = range?.to ? startOfDayIso(range.to) : null

  const workouts = await db.workouts
    .where('id')
    .anyOf(active.map((record) => record.workoutId))
    .toArray()
  const workoutMap = new Map(
    workouts
      .filter(
        (workout) =>
          workout.status === 'completed' &&
          workout.deletedAt === null &&
          (!fromIso || workout.startedAt >= fromIso) &&
          (!toIso || workout.startedAt < toIso),
      )
      .map((workout) => [workout.id, workout]),
  )

  const byDate = new Map<
    string,
    { iso: string; weight: number; reps: number }
  >()

  for (const record of active) {
    const workout = workoutMap.get(record.workoutId)
    if (!workout) continue

    const sets = await db.sets
      .where('workoutExerciseId')
      .equals(record.id)
      .toArray()
    const done = sets.filter(
      (set) => set.deletedAt === null && set.done,
    )
    if (done.length === 0) continue

    const bestWeight = [...done].sort(
      (left, right) =>
        right.weight - left.weight || right.reps - left.reps,
    )[0]
    const bestReps = [...done].sort(
      (left, right) =>
        right.reps - left.reps || right.weight - left.weight,
    )[0]
    if (!bestWeight || !bestReps) continue

    const key = dayKey(workout.startedAt)
    const existing = byDate.get(key)

    byDate.set(key, {
      iso: workout.startedAt,
      weight:
        existing === undefined
          ? bestWeight.weight
          : Math.max(existing.weight, bestWeight.weight),
      reps:
        existing === undefined
          ? bestReps.reps
          : Math.max(existing.reps, bestReps.reps),
    })
  }

  const days = [...byDate.entries()]
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([, day]) => day)

  return {
    metric,
    points: days.map((day) => ({
      label: formatShortDate(day.iso),
      value: metric === 'weight' ? day.weight : day.reps,
    })),
  }
}

export const addExerciseToWorkout = async (
  workoutId: string,
  exercise: Exercise,
): Promise<WorkoutExerciseRecord> => {
  const existing = await db.workoutExercises
    .where('workoutId')
    .equals(workoutId)
    .filter(
      (record) =>
        record.exerciseId === exercise.id && record.deletedAt === null,
    )
    .first()
  if (existing) return existing

  const all = await db.workoutExercises
    .where('workoutId')
    .equals(workoutId)
    .toArray()
  const position = all.length
  const timestamp = now()
  const lastPerformance = await getLastExercisePerformance(exercise.id)

  const record: WorkoutExerciseRecord = {
    id: crypto.randomUUID(),
    workoutId,
    exerciseId: exercise.id,
    name: exercise.name,
    muscle: exercise.muscle,
    position,
    ...baseMeta(),
  }

  const sets: WorkoutSetRecord[] = [0].map((index) => {
    const previous = lastPerformance?.sets[index]
    const fallbackReps = exercise.loadType === 'duration' ? 30 : 10
    return {
      id: crypto.randomUUID(),
      workoutExerciseId: record.id,
      position: index,
      weight: exercise.loadType === 'duration' ? 0 : (previous?.weight ?? 0),
      reps: previous?.reps ?? fallbackReps,
      done: false,
      previous: previous ? setValueLabel(exercise.loadType, previous) : null,
      createdAt: timestamp,
      updatedAt: timestamp,
      deletedAt: null,
      rev: 0,
    }
  })

  await db.transaction(
    'rw',
    db.workoutExercises,
    db.sets,
    db.outbox,
    async () => {
      await db.workoutExercises.put(record)
      await db.sets.bulkPut(sets)
      await queueChange('workoutExercises', record.id)
      await Promise.all(
        sets.map((set) => queueChange('sets', set.id)),
      )
    },
  )

  return record
}

export const addSet = async (
  workoutExerciseId: string,
): Promise<WorkoutSetRecord | null> => {
  const exercise = await db.workoutExercises.get(workoutExerciseId)
  if (!exercise || exercise.deletedAt !== null) return null
  const exerciseRecord = await db.exercises.get(exercise.exerciseId)

  const existing = await db.sets
    .where('workoutExerciseId')
    .equals(workoutExerciseId)
    .toArray()
  const previous = existing
    .filter((set) => set.deletedAt === null)
    .sort((left, right) => left.position - right.position)
    .at(-1)

  const timestamp = now()
  const record: WorkoutSetRecord = {
    id: crypto.randomUUID(),
    workoutExerciseId,
    position: existing.length,
    weight: exerciseRecord?.loadType === 'duration' ? 0 : (previous?.weight ?? 0),
    reps:
      previous?.reps ??
      (exerciseRecord?.loadType === 'duration' ? 30 : 10),
    done: false,
    previous: null,
    createdAt: timestamp,
    updatedAt: timestamp,
    deletedAt: null,
    rev: 0,
  }

  await db.transaction('rw', db.sets, db.outbox, async () => {
    await db.sets.put(record)
    await queueChange('sets', record.id)
  })

  return record
}

export const updateSet = async (
  setId: string,
  patch: Partial<Pick<WorkoutSetRecord, 'weight' | 'reps' | 'done'>>,
): Promise<void> => {
  const record = await db.sets.get(setId)
  if (!record || record.deletedAt !== null) return

  await db.transaction('rw', db.sets, db.outbox, async () => {
    await db.sets.put({ ...record, ...patch, updatedAt: now() })
    await queueChange('sets', setId)
  })
}

export const removeSet = async (setId: string): Promise<void> => {
  const record = await db.sets.get(setId)
  if (!record) return

  await db.transaction('rw', db.sets, db.outbox, async () => {
    await db.sets.put({
      ...record,
      deletedAt: now(),
      updatedAt: now(),
    })
    await queueChange('sets', setId)
  })
}

export const removeExerciseFromWorkout = async (
  workoutExerciseId: string,
): Promise<boolean> => {
  const record = await db.workoutExercises.get(workoutExerciseId)
  if (!record || record.deletedAt !== null) return false

  const timestamp = now()
  const sets = (
    await db.sets
      .where('workoutExerciseId')
      .equals(workoutExerciseId)
      .toArray()
  ).filter((set) => set.deletedAt === null)

  await db.transaction(
    'rw',
    db.workoutExercises,
    db.sets,
    db.outbox,
    async () => {
      await db.workoutExercises.put({
        ...record,
        deletedAt: timestamp,
        updatedAt: timestamp,
      })
      await queueChange('workoutExercises', workoutExerciseId)

      if (sets.length > 0) {
        await db.sets.bulkPut(
          sets.map((set) => ({
            ...set,
            deletedAt: timestamp,
            updatedAt: timestamp,
          })),
        )
        await Promise.all(
          sets.map((set) => queueChange('sets', set.id)),
        )
      }
    },
  )

  return true
}

export const getWorkoutVolume = async (
  workoutId: string,
): Promise<{ volumeKg: number; doneSets: number; totalSets: number }> => {
  const exercises = await db.workoutExercises
    .where('workoutId')
    .equals(workoutId)
    .toArray()
  const ids = exercises
    .filter((exercise) => exercise.deletedAt === null)
    .map((exercise) => exercise.id)
  const sets =
    ids.length > 0
      ? await db.sets.where('workoutExerciseId').anyOf(ids).toArray()
      : []
  const activeSets = sets.filter((set) => set.deletedAt === null)

  return {
    volumeKg: Math.max(
      0,
      activeSets
        .filter((set) => set.done)
        .reduce((sum, set) => sum + set.weight * set.reps, 0),
    ),
    doneSets: activeSets.filter((set) => set.done).length,
    totalSets: activeSets.length,
  }
}

export const finishWorkout = async (
  workoutId: string,
): Promise<WorkoutRecord | null> => {
  const record = await db.workouts.get(workoutId)
  if (!record) return null

  const { volumeKg } = await getWorkoutVolume(workoutId)
  const finishedAt = now()
  const durationSec = Math.max(
    0,
    Math.round(
      (instantFrom(finishedAt).epochMilliseconds -
        instantFrom(record.startedAt).epochMilliseconds) /
        1000,
    ),
  )

  const next: WorkoutRecord = {
    ...record,
    status: 'completed',
    finishedAt,
    durationSec,
    volumeKg,
    updatedAt: finishedAt,
  }

  await db.transaction('rw', db.workouts, db.outbox, async () => {
    await db.workouts.put(next)
    await queueChange('workouts', workoutId)
  })

  return next
}

export const getExerciseBestResult = async (
  exerciseId: string,
  range?: ExerciseHistoryRange,
): Promise<ExerciseBestResult | null> => {
  const [exercise, records] = await Promise.all([
    db.exercises.get(exerciseId),
    db.workoutExercises
      .where('exerciseId')
      .equals(exerciseId)
      .toArray(),
  ])
  const active = records.filter((record) => record.deletedAt === null)
  if (active.length === 0) return null

  const workouts = await db.workouts
    .where('id')
    .anyOf(active.map((record) => record.workoutId))
    .toArray()
  const fromIso = range?.from ? startOfDayIso(range.from) : null
  const toIso = range?.to ? startOfDayIso(range.to) : null
  const completed = workouts.filter(
    (workout) =>
      workout.status === 'completed' &&
      workout.deletedAt === null &&
      (!fromIso || workout.startedAt >= fromIso) &&
      (!toIso || workout.startedAt < toIso),
  )
  if (completed.length === 0) return null

  const metric = metricForLoadType(exercise?.loadType)

  let best:
    | {
        weight: number
        reps: number
        startedAt: string
      }
    | null = null

  for (const workout of completed) {
    const candidates = active.filter(
      (record) => record.workoutId === workout.id,
    )

    for (const record of candidates) {
      const sets = await db.sets
        .where('workoutExerciseId')
        .equals(record.id)
        .toArray()

      for (const set of sets) {
        if (set.deletedAt !== null || !set.done) continue

        const better =
          !best ||
          (metric === 'weight'
            ? set.weight > best.weight ||
              (set.weight === best.weight && set.reps > best.reps)
            : set.reps > best.reps ||
              (set.reps === best.reps && set.weight > best.weight))

        if (better) {
          best = {
            weight: set.weight,
            reps: set.reps,
            startedAt: workout.startedAt,
          }
        }
      }
    }
  }

  if (!best) return null

  return {
    metric,
    weight: best.weight,
    reps: best.reps,
    date: best.startedAt,
    relative: formatRelativeDate(best.startedAt),
  }
}

export const getMeta = async <T>(key: string): Promise<T | undefined> => {
  const entry = await db.meta.get(key)
  return entry?.value as T | undefined
}

export const setMeta = async (key: string, value: unknown): Promise<void> => {
  await db.meta.put({ key, value })
}

export const deleteMeta = async (key: string): Promise<void> => {
  await db.meta.delete(key)
}

export const isOnboardingCompleted = async (): Promise<boolean> => {
  return (await getMeta<boolean>('onboarding.completed')) === true
}

export const readEntityRecord = async (
  entity: SyncEntity,
  id: string,
): Promise<EntityRecord | undefined> => {
  switch (entity) {
    case 'muscleGroups':
      return db.muscleGroups.get(id)
    case 'exercises':
      return db.exercises.get(id)
    case 'workouts':
      return db.workouts.get(id)
    case 'workoutExercises':
      return db.workoutExercises.get(id)
    case 'sets':
      return db.sets.get(id)
  }
}

export const listOutbox = async (): Promise<OutboxItem[]> => {
  return db.outbox.orderBy('createdAt').toArray()
}

export const markEntitySynced = async (
  entity: SyncEntity,
  id: string,
  rev: number,
  expectedUpdatedAt: string,
): Promise<void> => {
  const key = `${entity}:${id}`

  switch (entity) {
    case 'muscleGroups': {
      const record = await db.muscleGroups.get(id)
      if (!record || record.updatedAt !== expectedUpdatedAt) return
      await db.transaction('rw', db.muscleGroups, db.outbox, async () => {
        await db.muscleGroups.put({ ...record, rev })
        await db.outbox.delete(key)
      })
      return
    }
    case 'exercises': {
      const record = await db.exercises.get(id)
      if (!record || record.updatedAt !== expectedUpdatedAt) return
      await db.transaction('rw', db.exercises, db.outbox, async () => {
        await db.exercises.put({ ...record, rev })
        await db.outbox.delete(key)
      })
      return
    }
    case 'workouts': {
      const record = await db.workouts.get(id)
      if (!record || record.updatedAt !== expectedUpdatedAt) return
      await db.transaction('rw', db.workouts, db.outbox, async () => {
        await db.workouts.put({ ...record, rev })
        await db.outbox.delete(key)
      })
      return
    }
    case 'workoutExercises': {
      const record = await db.workoutExercises.get(id)
      if (!record || record.updatedAt !== expectedUpdatedAt) return
      await db.transaction(
        'rw',
        db.workoutExercises,
        db.outbox,
        async () => {
          await db.workoutExercises.put({ ...record, rev })
          await db.outbox.delete(key)
        },
      )
      return
    }
    case 'sets': {
      const record = await db.sets.get(id)
      if (!record || record.updatedAt !== expectedUpdatedAt) return
      await db.transaction('rw', db.sets, db.outbox, async () => {
        await db.sets.put({ ...record, rev })
        await db.outbox.delete(key)
      })
    }
  }
}

export const clearOutbox = async (entity: SyncEntity, id: string) => {
  await db.outbox.delete(`${entity}:${id}`)
}

export const hasPendingChange = async (
  entity: SyncEntity,
  id: string,
): Promise<boolean> => {
  return Boolean(await db.outbox.get(`${entity}:${id}`))
}

export const countPendingChanges = async (): Promise<number> => {
  return db.outbox.count()
}

export const queueAllLocalRecords = async (): Promise<void> => {
  await db.transaction(
    'rw',
    [
      db.muscleGroups,
      db.exercises,
      db.workouts,
      db.workoutExercises,
      db.sets,
      db.outbox,
    ],
    async () => {
      const [groups, exercises, workouts, workoutExercises, sets] =
        await Promise.all([
          db.muscleGroups.toArray(),
          db.exercises.toArray(),
          db.workouts.toArray(),
          db.workoutExercises.toArray(),
          db.sets.toArray(),
        ])

      const items: OutboxItem[] = [
        ...groups
          .filter((record) => record.deletedAt === null)
          .map((record) => ({
            key: `muscleGroups:${record.id}`,
            entity: 'muscleGroups' as const,
            entityId: record.id,
            createdAt: now(),
            attempts: 0,
          })),
        ...exercises
          .filter((record) => record.deletedAt === null)
          .map((record) => ({
            key: `exercises:${record.id}`,
            entity: 'exercises' as const,
            entityId: record.id,
            createdAt: now(),
            attempts: 0,
          })),
        ...workouts
          .filter((record) => record.deletedAt === null)
          .map((record) => ({
            key: `workouts:${record.id}`,
            entity: 'workouts' as const,
            entityId: record.id,
            createdAt: now(),
            attempts: 0,
          })),
        ...workoutExercises
          .filter((record) => record.deletedAt === null)
          .map((record) => ({
            key: `workoutExercises:${record.id}`,
            entity: 'workoutExercises' as const,
            entityId: record.id,
            createdAt: now(),
            attempts: 0,
          })),
        ...sets
          .filter((record) => record.deletedAt === null)
          .map((record) => ({
            key: `sets:${record.id}`,
            entity: 'sets' as const,
            entityId: record.id,
            createdAt: now(),
            attempts: 0,
          })),
      ]

      if (items.length > 0) await db.outbox.bulkPut(items)
    },
  )
}

export const clearLocalData = async (): Promise<void> => {
  await db.transaction(
    'rw',
    [
      db.muscleGroups,
      db.exercises,
      db.workouts,
      db.workoutExercises,
      db.sets,
      db.outbox,
    ],
    async () => {
      await Promise.all([
        db.muscleGroups.clear(),
        db.exercises.clear(),
        db.workouts.clear(),
        db.workoutExercises.clear(),
        db.sets.clear(),
        db.outbox.clear(),
      ])
    },
  )
}
