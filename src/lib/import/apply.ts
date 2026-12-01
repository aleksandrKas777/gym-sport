import { db, seedMuscleGroups } from '@/lib/db/db'
import {
  UNGROUPED_GROUP_ID,
  UNGROUPED_GROUP_NAME,
} from '@/lib/db/schema'
import type {
  ExerciseRecord,
  OutboxItem,
  SyncEntity,
  WorkoutExerciseRecord,
  WorkoutRecord,
  WorkoutSetRecord,
} from '@/types'
import type { LegacyImportPlan } from './legacy-sheet'

export type LegacyImportResult = {
  workouts: number
  exercises: number
  sets: number
  skippedWorkouts: number
}

const localDateKey = (iso: string): string => {
  const date = new Date(iso)
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(
    2,
    '0',
  )}-${String(date.getDate()).padStart(2, '0')}`
}

const outboxItem = (
  entity: SyncEntity,
  entityId: string,
  createdAt: string,
): OutboxItem => ({
  key: `${entity}:${entityId}`,
  entity,
  entityId,
  createdAt,
  attempts: 0,
})

export const importLegacyPlan = async (
  plan: LegacyImportPlan,
): Promise<LegacyImportResult> => {
  await seedMuscleGroups()

  const [groups, existingExercises, completedWorkouts] = await Promise.all([
    db.muscleGroups.toArray(),
    db.exercises.toArray(),
    db.workouts
      .filter(
        (record) =>
          record.status === 'completed' && record.deletedAt === null,
      )
      .toArray(),
  ])

  const groupByName = new Map(groups.map((group) => [group.name, group]))
  const groupIdFor = (name: string): string =>
    groupByName.get(name)?.id ??
    groupByName.get(UNGROUPED_GROUP_NAME)?.id ??
    UNGROUPED_GROUP_ID

  const exerciseByName = new Map(
    existingExercises.map((exercise) => [
      exercise.name.toLocaleLowerCase('ru-RU').trim(),
      exercise,
    ]),
  )

  const existingDates = new Set(
    completedWorkouts.map((workout) => localDateKey(workout.startedAt)),
  )

  const timestamp = new Date().toISOString()
  const newExercises: ExerciseRecord[] = []
  const newWorkouts: WorkoutRecord[] = []
  const newWorkoutExercises: WorkoutExerciseRecord[] = []
  const newSets: WorkoutSetRecord[] = []
  const outbox: OutboxItem[] = []
  let skippedWorkouts = 0

  for (const planWorkout of plan.workouts) {
    if (existingDates.has(planWorkout.dateKey)) {
      skippedWorkouts += 1
      continue
    }

    const workoutId = crypto.randomUUID()
    let volumeKg = 0

    planWorkout.sets.forEach((planSet, index) => {
      const key = planSet.exercise.toLocaleLowerCase('ru-RU').trim()
      let exercise = exerciseByName.get(key)

      if (!exercise) {
        exercise = {
          id: crypto.randomUUID(),
          name: planSet.exercise,
          muscle: planSet.muscle,
          muscleGroupId: groupIdFor(planSet.muscle),
          loadType: planSet.loadType,
          comment: null,
          createdAt: timestamp,
          updatedAt: timestamp,
          deletedAt: null,
          rev: 0,
        }
        exerciseByName.set(key, exercise)
        newExercises.push(exercise)
        outbox.push(outboxItem('exercises', exercise.id, timestamp))
      }

      const workoutExerciseId = crypto.randomUUID()
      newWorkoutExercises.push({
        id: workoutExerciseId,
        workoutId,
        exerciseId: exercise.id,
        name: exercise.name,
        muscle: exercise.muscle,
        position: index,
        createdAt: timestamp,
        updatedAt: timestamp,
        deletedAt: null,
        rev: 0,
      })
      outbox.push(
        outboxItem('workoutExercises', workoutExerciseId, timestamp),
      )

      const setId = crypto.randomUUID()
      newSets.push({
        id: setId,
        workoutExerciseId,
        position: 0,
        weight: planSet.weight,
        reps: planSet.reps,
        done: true,
        previous: null,
        createdAt: timestamp,
        updatedAt: timestamp,
        deletedAt: null,
        rev: 0,
      })
      outbox.push(outboxItem('sets', setId, timestamp))

      volumeKg += planSet.weight * planSet.reps
    })

    newWorkouts.push({
      id: workoutId,
      title: 'Тренировка',
      status: 'completed',
      startedAt: planWorkout.startedAt,
      finishedAt: planWorkout.startedAt,
      durationSec: 0,
      volumeKg: Math.round(volumeKg * 10) / 10,
      createdAt: timestamp,
      updatedAt: timestamp,
      deletedAt: null,
      rev: 0,
    })
    outbox.push(outboxItem('workouts', workoutId, timestamp))
  }

  if (newWorkouts.length > 0) {
    await db.transaction(
      'rw',
      [
        db.exercises,
        db.workouts,
        db.workoutExercises,
        db.sets,
        db.outbox,
      ],
      async () => {
        if (newExercises.length > 0) {
          await db.exercises.bulkPut(newExercises)
        }
        await db.workouts.bulkPut(newWorkouts)
        await db.workoutExercises.bulkPut(newWorkoutExercises)
        await db.sets.bulkPut(newSets)
        await db.outbox.bulkPut(outbox)
      },
    )
  }

  return {
    workouts: newWorkouts.length,
    exercises: newExercises.length,
    sets: newSets.length,
    skippedWorkouts,
  }
}
