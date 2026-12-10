/** Fine-grained muscle keys. Mirrors the allowed values of exercises.primary_muscles / secondary_muscles. */
export const MUSCLES = [
  'chest',
  'front_delts',
  'side_delts',
  'rear_delts',
  'biceps',
  'triceps',
  'forearms',
  'abs',
  'obliques',
  'lats',
  'upper_back',
  'traps',
  'lower_back',
  'glutes',
  'quads',
  'hamstrings',
  'adductors',
  'calves',
] as const

export type Muscle = (typeof MUSCLES)[number]

/** How the body map is coloured. */
export type MuscleMode = 'balance' | 'recovery' | 'last'

/** One row of public.muscle_stats(p_days). */
export interface MuscleStat {
  muscle: Muscle
  /** Weighted sets in the window (primary = 1, secondary = 0.5). */
  sets: number
  /** Weighted volume (reps × kg) in the window. */
  volume: number
  /** Last workout day (any time, not just the window) that hit this muscle. */
  lastTrained: string | null
  /** Whole days since lastTrained in the member's timezone (null = never). */
  daysSince: number | null
  /** 0–100, 100 = fully recovered. */
  recovery: number
}

export interface MuscleExercise {
  id: string
  name: string
  equipment: string
  isPrimary: boolean
  /** My weighted sets of this exercise in the window. */
  mySets: number
}

/** The muscle_group values of the exercises table (coarse groups). */
export type MuscleGroupKey = 'chest' | 'back' | 'shoulders' | 'arms' | 'legs' | 'core' | 'full_body' | 'cardio'
