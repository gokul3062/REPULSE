import { supabase } from '@/lib/supabase'
import { isMuscle } from './data'
import type { Muscle, MuscleExercise, MuscleStat } from './types'

/** Per-muscle stats for the signed-in member over the last `days` days (all 18 muscles, in body order). */
export async function getMuscleStats(days: number): Promise<MuscleStat[]> {
  const { data, error } = await supabase.rpc('muscle_stats', { p_days: days })
  if (error) throw error
  return ((data ?? []) as any[])
    .filter((r) => isMuscle(r.muscle))
    .map((r) => ({
      muscle: r.muscle as Muscle,
      sets: Number(r.sets ?? 0),
      volume: Number(r.volume ?? 0),
      lastTrained: r.last_trained ?? null,
      daysSince: r.days_since ?? null,
      recovery: Number(r.recovery ?? 100),
    }))
}

/** Exercises that train a muscle (built-in + my own), my most-used first. */
export async function getMuscleExercises(muscle: Muscle, days: number): Promise<MuscleExercise[]> {
  const { data, error } = await supabase.rpc('muscle_exercises', { p_muscle: muscle, p_days: days })
  if (error) throw error
  return ((data ?? []) as any[]).map((r) => ({
    id: r.id,
    name: r.name,
    equipment: r.equipment,
    isPrimary: !!r.is_primary,
    mySets: Number(r.my_sets ?? 0),
  }))
}
