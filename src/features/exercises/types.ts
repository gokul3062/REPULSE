import type { Muscle } from '@/features/muscles'
import type { Exercise, MuscleGroup, Tracking } from '@/features/workouts/types'

/** Mirrors the exercises.equipment check constraint. */
export const EQUIPMENT = ['barbell', 'dumbbell', 'machine', 'cable', 'bodyweight', 'kettlebell', 'band', 'ez_bar', 'medicine_ball', 'exercise_ball', 'foam_roll', 'other', 'none'] as const
export type Equipment = (typeof EQUIPMENT)[number]

export const LEVELS = ['beginner', 'intermediate', 'expert'] as const
export type Level = (typeof LEVELS)[number]

/** Library category (exercises.category) — not the workout category. */
export const LIBRARY_CATEGORIES = ['strength', 'stretching', 'plyometrics', 'cardio', 'powerlifting', 'olympic_weightlifting', 'strongman'] as const
export type LibraryCategory = (typeof LIBRARY_CATEGORIES)[number]

export const EQUIPMENT_LABELS: Record<Equipment, string> = {
  barbell: 'Barbell',
  dumbbell: 'Dumbbell',
  machine: 'Machine',
  cable: 'Cable',
  bodyweight: 'Bodyweight',
  kettlebell: 'Kettlebell',
  band: 'Band',
  ez_bar: 'EZ bar',
  medicine_ball: 'Medicine ball',
  exercise_ball: 'Exercise ball',
  foam_roll: 'Foam roller',
  other: 'Other',
  none: 'No equipment',
}

export const LEVEL_LABELS: Record<Level, string> = { beginner: 'Beginner', intermediate: 'Intermediate', expert: 'Expert' }

export const CATEGORY_LABELS: Record<LibraryCategory, string> = {
  strength: 'Strength',
  stretching: 'Stretching',
  plyometrics: 'Plyometrics',
  cardio: 'Cardio',
  powerlifting: 'Powerlifting',
  olympic_weightlifting: 'Olympic lifting',
  strongman: 'Strongman',
}

export const TRACKING_LABELS: Record<Tracking, string> = {
  weight_reps: 'Weight × reps',
  reps: 'Reps only',
  duration: 'Time',
  distance_duration: 'Distance + time',
}

/** Body-part chips (coarse muscle_group). */
export const BODY_PARTS: { value: MuscleGroup; label: string }[] = [
  { value: 'chest', label: 'Chest' },
  { value: 'back', label: 'Back' },
  { value: 'shoulders', label: 'Shoulders' },
  { value: 'arms', label: 'Arms' },
  { value: 'legs', label: 'Legs' },
  { value: 'core', label: 'Core' },
  { value: 'cardio', label: 'Cardio' },
  { value: 'full_body', label: 'Full body' },
]

export const groupLabel = (g: string) => BODY_PARTS.find((b) => b.value === g)?.label ?? g
export const equipmentLabel = (e: string) => EQUIPMENT_LABELS[e as Equipment] ?? e

/** One row of the library list (only the columns the grid, filters and pickers need). */
export interface LibraryExercise extends Exercise {
  level: Level | null
  category: LibraryCategory | null
  /** Start / end position frames, relative to the image CDN base (see images.ts). */
  images: string[]
  primary_muscles: Muscle[]
  secondary_muscles: Muscle[]
  /** Custom exercise photo (storage path) and its signed URL. */
  photo_path: string | null
  photo_url: string | null
}

/** Full exercise for the detail screen / info sheet. */
export interface ExerciseDetail extends LibraryExercise {
  steps: string[]
  instructions: string | null
  force: 'push' | 'pull' | 'static' | null
  mechanic: 'compound' | 'isolation' | null
  source: string | null
}

/** Client-side library filters. Every facet is optional; `null` = any. */
export interface ExerciseFilter {
  query: string
  part: MuscleGroup | 'mine' | null
  muscle: Muscle | null
  equipment: Equipment | null
  level: Level | null
  category: LibraryCategory | null
}

export const EMPTY_FILTER: ExerciseFilter = { query: '', part: null, muscle: null, equipment: null, level: null, category: null }

export interface NewExercise {
  name: string
  muscleGroup: MuscleGroup
  equipment: Equipment
  tracking: Tracking
  primary: Muscle[]
  secondary: Muscle[]
  /** Local photo uri (already EXIF-stripped), uploaded to exercise-photos/{user}/… */
  photoUri?: string | null
}
