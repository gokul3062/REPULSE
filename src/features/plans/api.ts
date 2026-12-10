import { supabase } from '@/lib/supabase'
import type { Plan, PlanDay, PlanSettings, Suggestion, TemplatePayload, WorkoutTemplate } from './types'

const SELECT = `id, owner_id, squad_id, name, category, description, est_minutes, created_at, updated_at,
  profiles(display_name), squads(name),
  template_exercises(id, exercise_id, position, target_sets, target_reps, target_weight_kg, target_duration_sec, rest_sec,
    superset_group, progression_kg, progression_pct, progression_requires_all_reps,
    exercises(id, name, muscle_group, equipment, tracking, instructions))`

const num = (v: unknown) => (v == null ? null : Number(v))

function toTemplate(r: any): WorkoutTemplate {
  return {
    id: r.id,
    owner_id: r.owner_id,
    squad_id: r.squad_id,
    name: r.name,
    category: r.category,
    description: r.description,
    est_minutes: r.est_minutes,
    created_at: r.created_at,
    updated_at: r.updated_at,
    owner_name: r.profiles?.display_name ?? null,
    squad_name: r.squads?.name ?? null,
    exercises: ((r.template_exercises ?? []) as any[])
      .filter((e) => e.exercises) // an exercise we can no longer see (e.g. after unsharing) is skipped
      .sort((a, b) => a.position - b.position)
      .map((e) => ({
        id: e.id,
        exercise_id: e.exercise_id,
        position: e.position,
        target_sets: e.target_sets,
        target_reps: e.target_reps,
        target_weight_kg: num(e.target_weight_kg),
        target_duration_sec: e.target_duration_sec,
        rest_sec: e.rest_sec,
        superset_group: e.superset_group,
        progression_kg: num(e.progression_kg),
        progression_pct: num(e.progression_pct),
        progression_requires_all_reps: !!e.progression_requires_all_reps,
        exercise: e.exercises,
      })),
  }
}

/** Built-ins + mine + shared with my squads (RLS decides). */
export async function listTemplates(): Promise<WorkoutTemplate[]> {
  const { data, error } = await supabase.from('workout_templates').select(SELECT).order('name')
  if (error) throw error
  return (data ?? []).map(toTemplate)
}

export async function getTemplate(id: string): Promise<WorkoutTemplate | null> {
  const { data, error } = await supabase.from('workout_templates').select(SELECT).eq('id', id).maybeSingle()
  if (error) throw error
  return data ? toTemplate(data) : null
}

/** Create (no id) or update a template and replace its exercises in one transaction. Returns the id. */
export async function saveTemplate(payload: TemplatePayload): Promise<string> {
  const { data, error } = await supabase.rpc('save_template', { payload })
  if (error) throw error
  return data as string
}

export async function deleteTemplate(id: string) {
  const { error } = await supabase.from('workout_templates').delete().eq('id', id)
  if (error) throw error
}

/** Share with one of my squads (or null = private). */
export async function setTemplateSquad(id: string, squadId: string | null) {
  const { error } = await supabase.from('workout_templates').update({ squad_id: squadId }).eq('id', id)
  if (error) throw error
}

/** Progression: suggested weight (kg) per template row, from my own history. */
export async function getSuggestions(templateId: string): Promise<Suggestion[]> {
  const { data, error } = await supabase.rpc('template_suggestions', { p_template: templateId })
  if (error) throw error
  return ((data ?? []) as any[]).map((r) => ({
    template_exercise_id: r.template_exercise_id,
    last_date: r.last_date,
    last_weight_kg: num(r.last_weight_kg),
    all_reps_hit: r.all_reps_hit,
    suggested_weight_kg: num(r.suggested_weight_kg),
  }))
}

const DEFAULT_SETTINGS: PlanSettings = { mode: 'fixed', rotation: [], rotation_next: 0 }

export async function getPlan(): Promise<Plan> {
  const [days, settings] = await Promise.all([
    supabase.from('plan_days').select('weekday, template_id').order('weekday'),
    supabase.from('plan_settings').select('mode, rotation, rotation_next').maybeSingle(),
  ])
  if (days.error) throw days.error
  if (settings.error) throw settings.error
  return {
    days: (days.data ?? []) as PlanDay[],
    settings: (settings.data as PlanSettings | null) ?? DEFAULT_SETTINGS,
    today: (new Date().getDay() + 6) % 7,
  }
}

/** templateId: string = that routine, null = rest day, undefined = clear the day. */
export async function setPlanDay(userId: string, weekday: number, templateId: string | null | undefined) {
  const q =
    templateId === undefined
      ? supabase.from('plan_days').delete().eq('user_id', userId).eq('weekday', weekday)
      : supabase.from('plan_days').upsert({ user_id: userId, weekday, template_id: templateId })
  const { error } = await q
  if (error) throw error
}

export async function savePlanSettings(userId: string, settings: PlanSettings) {
  const len = settings.rotation.length
  const { error } = await supabase.from('plan_settings').upsert({ user_id: userId, ...settings, rotation_next: len ? settings.rotation_next % len : 0 })
  if (error) throw error
}

/** Moves the rotation on if `templateId` was the routine that was due (no-op otherwise). */
export async function advanceRotation(templateId: string) {
  const { error } = await supabase.rpc('advance_rotation', { p_template: templateId })
  if (error) throw error
}
