import type { MuscleGroup } from '@/features/workouts/types'

export type Period = 'week' | 'month' | 'year'
export type ProgressTab = 'overview' | 'body' | 'lifts' | 'effort'

/** One of my workouts, reduced to what the charts need. */
export interface ActivityRow {
  local_date: string
  duration_min: number
  calories_kcal: number
  distance_km: number
  total_volume_kg: number
}

export interface Totals {
  workouts: number
  minutes: number
  kcal: number
  volumeKg: number
  distanceKm: number
}

/** streak_stats(): strict and rest-aware streaks (rest days from profiles.rest_days don't break the latter). */
export interface StreakStats {
  current: number
  longest: number
  total_days: number
  rest_aware_current: number
}

/** personal_records(): one row per exercise with weighted sets. Weights in kg. */
export interface PersonalRecord {
  exercise_id: string
  exercise_name: string
  muscle_group: MuscleGroup
  heaviest_kg: number
  heaviest_reps: number
  heaviest_on: string
  best_1rm_kg: number
  best_1rm_on: string
  best_brzycki_kg: number | null
  best_brzycki_on: string | null
  best_volume_kg: number
  best_volume_weight_kg: number
  best_volume_reps: number
  best_volume_on: string
  sets_logged: number
  last_pr_on: string
  is_new: boolean
}

export interface E1rmPoint {
  local_date: string
  best_1rm_kg: number
  best_brzycki_kg: number | null
  top_weight_kg: number
}

export interface BodyMetric {
  id: string
  measured_on: string
  weight_kg: number
  body_fat_pct: number | null
  note: string | null
  created_at: string
}

export interface BodyMetricInput {
  measured_on: string
  weight_kg: number
  body_fat_pct: number | null
  note: string | null
}

export interface MeasurementCategory {
  id: string
  name: string
  unit: string
  created_at: string
}

export interface Measurement {
  id: string
  category_id: string
  measured_on: string
  value: number
  note: string | null
}

export interface StepDay {
  log_date: string
  steps: number
}
