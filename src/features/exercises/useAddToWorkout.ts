import { router } from 'expo-router'
import { haptics } from '@/lib/haptics'
import { session, useWorkoutSession } from '@/features/workouts/session/store'
import type { WorkoutCategory } from '@/features/workouts/types'
import type { LibraryExercise } from './types'

function categoryFor(ex: Pick<LibraryExercise, 'muscle_group' | 'category'>): WorkoutCategory {
  if (ex.muscle_group === 'cardio' || ex.category === 'cardio') return 'Cardio'
  if (ex.category === 'plyometrics') return 'HIIT'
  if (ex.category === 'stretching') return 'Other'
  return 'Strength'
}

/** "Add to workout" when a session is running (resumes a finished-but-unposted one), else "Start with this". */
export function useAddToWorkout() {
  const active = useWorkoutSession()
  const inSession = !!active
  const already = (id: string) => !!active?.exercises.some((e) => e.exercise.id === id)

  function run(ex: LibraryExercise) {
    haptics.tap()
    const item = { id: ex.id, name: ex.name, muscle_group: ex.muscle_group, tracking: ex.tracking, equipment: ex.equipment }
    if (active) {
      if (active.endedAt) session.resume()
      session.addExercise(item)
    } else {
      session.start(categoryFor(ex))
      session.addExercise(item)
    }
    router.push('/workout/session')
  }

  return { inSession, label: inSession ? 'Add to workout' : 'Start a workout with this', already, run }
}
