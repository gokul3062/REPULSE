import type { Exercise, WorkoutCategory } from '@/features/workouts/types'

export type TemplateExerciseInfo = Pick<Exercise, 'id' | 'name' | 'muscle_group' | 'equipment' | 'tracking' | 'instructions'>

export interface TemplateExercise {
  id: string
  exercise_id: string
  position: number
  target_sets: number
  target_reps: number | null
  target_weight_kg: number | null
  target_duration_sec: number | null
  rest_sec: number
  superset_group: number | null
  progression_kg: number | null
  progression_pct: number | null
  progression_requires_all_reps: boolean
  exercise: TemplateExerciseInfo
}

export interface WorkoutTemplate {
  id: string
  owner_id: string | null // null = built-in
  squad_id: string | null // set = shared with that squad
  name: string
  category: WorkoutCategory
  description: string | null
  est_minutes: number | null
  created_at: string
  updated_at: string
  owner_name: string | null
  squad_name: string | null
  exercises: TemplateExercise[]
}

export type TemplateKind = 'builtin' | 'mine' | 'squad'

/** Body of save_template(). Weights in kg. */
export interface TemplatePayload {
  id?: string
  name: string
  category: WorkoutCategory
  description: string | null
  est_minutes: number | null
  squad_id: string | null
  exercises: {
    exercise_id: string
    target_sets: number
    target_reps: number | null
    target_weight_kg: number | null
    target_duration_sec: number | null
    rest_sec: number
    superset_group: number | null
    progression_kg: number | null
    progression_pct: number | null
    progression_requires_all_reps: boolean
  }[]
}

export interface Suggestion {
  template_exercise_id: string
  last_date: string | null
  last_weight_kg: number | null
  all_reps_hit: boolean | null
  suggested_weight_kg: number | null
}

export type PlanMode = 'fixed' | 'rotation'

export interface PlanDay {
  weekday: number // 0 = Monday … 6 = Sunday
  template_id: string | null // null = explicit rest day
}

export interface PlanSettings {
  mode: PlanMode
  rotation: string[]
  rotation_next: number
}

export interface Plan {
  days: PlanDay[]
  settings: PlanSettings
  /** Local weekday (Mon = 0) when the plan was fetched, so screens never read the clock during render. */
  today: number
}

export const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'] as const
export const WEEKDAYS_SHORT = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const
