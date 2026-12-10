import type { Ionicons } from '@expo/vector-icons'
import { formatDuration } from '@/features/workouts/calories'
import { WORKOUT_CATEGORIES } from '@/features/workouts/types'
import type { TemplateExercise, WorkoutTemplate } from './types'

type IconName = keyof typeof Ionicons.glyphMap

export const categoryIcon = (category: string): IconName => WORKOUT_CATEGORIES.find((c) => c.value === category)?.icon ?? 'barbell'

/** kg → user unit, rounded to 0.25. */
export const fromKg = (kg: number, toKg: number) => Math.round((kg / toKg) * 4) / 4

/** "4 × 8 · 60 kg" / "3 × 45 s" */
export function formatTarget(e: Pick<TemplateExercise, 'target_sets' | 'target_reps' | 'target_weight_kg' | 'target_duration_sec'>, weightUnit: string, toKg: number) {
  const per = e.target_duration_sec ? `${e.target_duration_sec} s` : e.target_reps ? String(e.target_reps) : '—'
  const weight = e.target_weight_kg ? ` · ${fromKg(e.target_weight_kg, toKg)} ${weightUnit}` : ''
  return `${e.target_sets} × ${per}${weight}`
}

export const formatRest = (sec: number) => (sec ? `rest ${formatDuration(sec)}` : 'no rest')

export function progressionText(e: Pick<TemplateExercise, 'progression_kg' | 'progression_pct' | 'progression_requires_all_reps'>, weightUnit: string, toKg: number) {
  const parts: string[] = []
  if (e.progression_kg) parts.push(`+${fromKg(e.progression_kg, toKg)} ${weightUnit}`)
  if (e.progression_pct) parts.push(`+${e.progression_pct}%`)
  if (!parts.length) return null
  return `${parts.join(' ')} / week${e.progression_requires_all_reps ? ' when all reps are hit' : ''}`
}

/** Rough duration: ~40 s per working set + its rest, rounded to 5 min. */
export function estimateMinutes(exercises: Pick<TemplateExercise, 'target_sets' | 'rest_sec' | 'target_duration_sec'>[]) {
  const sec = exercises.reduce((a, e) => a + e.target_sets * ((e.target_duration_sec || 40) + e.rest_sec), 0)
  return sec ? Math.max(5, Math.round(sec / 60 / 5) * 5) : null
}

export function templateMeta(t: Pick<WorkoutTemplate, 'exercises' | 'est_minutes'>) {
  const n = t.exercises.length
  const min = t.est_minutes ?? estimateMinutes(t.exercises)
  return `${n} exercise${n === 1 ? '' : 's'}${min ? ` · ${min} min` : ''}`
}
