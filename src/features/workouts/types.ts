import type { Ionicons } from '@expo/vector-icons'

type IconName = keyof typeof Ionicons.glyphMap

/** Workout categories (spec §5E) with the MET value used for the calorie estimate. Mirrors public.workout_met(). */
export const WORKOUT_CATEGORIES = [
  { value: 'Strength', icon: 'barbell', met: 5.0, logsExercises: true },
  { value: 'Cardio', icon: 'heart', met: 7.0, logsExercises: true },
  { value: 'Running', icon: 'walk', met: 9.8, logsExercises: false },
  { value: 'Walking', icon: 'footsteps', met: 3.5, logsExercises: false },
  { value: 'Cycling', icon: 'bicycle', met: 7.5, logsExercises: false },
  { value: 'Yoga', icon: 'leaf', met: 2.5, logsExercises: false },
  { value: 'HIIT', icon: 'flash', met: 8.0, logsExercises: true },
  { value: 'Functional', icon: 'fitness', met: 6.0, logsExercises: true },
  { value: 'Sports', icon: 'football', met: 7.0, logsExercises: false },
  { value: 'Other', icon: 'ellipsis-horizontal', met: 5.0, logsExercises: true },
] as const satisfies readonly { value: string; icon: IconName; met: number; logsExercises: boolean }[]

export type WorkoutCategory = (typeof WORKOUT_CATEGORIES)[number]['value']

export type MuscleGroup = 'chest' | 'back' | 'shoulders' | 'arms' | 'legs' | 'core' | 'full_body' | 'cardio'
export type Tracking = 'weight_reps' | 'reps' | 'duration' | 'distance_duration'

export interface Exercise {
  id: string
  name: string
  muscle_group: MuscleGroup
  equipment: string
  tracking: Tracking
  created_by: string | null
  /** Short how-to cue (built-ins have one; custom exercises may not). */
  instructions?: string | null
}

export interface Checkin {
  id: string
  user_id: string
  photo_path: string
  caption: string | null
  category: string | null
  gym_name: string | null
  duration_min: number | null
  calories_kcal: number | null
  distance_km: number | null
  total_volume_kg: number
  total_sets: number
  is_sample: boolean
  local_date: string
  created_at: string
  display_name: string
  avatar_url: string | null
  photo_url: string | null
  /** Social counts (present on feed items; optional so other callers can build a Checkin without them). */
  reactions?: ReactionCount[]
  my_reactions?: string[]
  comment_count?: number
}

export interface ReactionCount {
  emoji: string
  count: number
}

/** Feed pagination cursor: (created_at, id) of the last item on the previous page. */
export interface FeedCursor {
  created_at: string
  id: string
}

export interface FeedPage {
  items: Checkin[]
  next: FeedCursor | null
}

export interface WorkoutSet {
  set_number: number
  reps: number | null
  weight_kg: number | null
  duration_sec: number | null
  distance_km: number | null
}

export interface WorkoutExerciseLog {
  id: string
  position: number
  name: string
  notes: string | null
  sets: WorkoutSet[]
}

export interface WorkoutDetail extends Checkin {
  started_at: string | null
  ended_at: string | null
  exercises: WorkoutExerciseLog[]
}

/** Quick photo-only check-in (no session). */
export interface NewCheckin {
  photoUri: string
  caption?: string
  category?: string
  gymName?: string
  durationMin?: number
}
