import { supabase } from '@/lib/supabase'
import type { ActivityRow, BodyMetric, BodyMetricInput, E1rmPoint, Measurement, MeasurementCategory, PersonalRecord, StepDay, StreakStats } from './types'

const num = (v: unknown) => (v == null ? 0 : Number(v))
const numOrNull = (v: unknown) => (v == null ? null : Number(v))

/** All my (non-deleted) workouts, light columns only – every activity chart is derived from this. */
export async function listMyActivity(userId: string): Promise<ActivityRow[]> {
  const { data, error } = await supabase
    .from('workout_checkins')
    .select('local_date, duration_min, calories_kcal, distance_km, total_volume_kg')
    .eq('user_id', userId)
    .is('deleted_at', null)
    .order('local_date', { ascending: true })
    .limit(5000)
  if (error) throw error
  return (data ?? []).map((r) => ({
    local_date: r.local_date as string,
    duration_min: num(r.duration_min),
    calories_kcal: num(r.calories_kcal),
    distance_km: num(r.distance_km),
    total_volume_kg: num(r.total_volume_kg),
  }))
}

export async function getStreakStats(userId: string): Promise<StreakStats> {
  const { data, error } = await supabase.rpc('streak_stats', { p_user: userId }).single()
  if (error) throw error
  return data as StreakStats
}

export async function getPersonalRecords(userId: string): Promise<PersonalRecord[]> {
  const { data, error } = await supabase.rpc('personal_records', { p_user: userId })
  if (error) throw error
  return ((data ?? []) as PersonalRecord[]).map((r) => ({
    ...r,
    heaviest_kg: num(r.heaviest_kg),
    best_1rm_kg: num(r.best_1rm_kg),
    best_brzycki_kg: numOrNull(r.best_brzycki_kg),
    best_volume_kg: num(r.best_volume_kg),
    best_volume_weight_kg: num(r.best_volume_weight_kg),
  }))
}

export async function getE1rmTrend(userId: string, exerciseId: string): Promise<E1rmPoint[]> {
  const { data, error } = await supabase.rpc('e1rm_trend', { p_user: userId, p_exercise: exerciseId })
  if (error) throw error
  return ((data ?? []) as E1rmPoint[]).map((p) => ({ ...p, best_1rm_kg: num(p.best_1rm_kg), best_brzycki_kg: numOrNull(p.best_brzycki_kg), top_weight_kg: num(p.top_weight_kg) }))
}

// ---------------------------------------------------------------- body weight (private to the owner via RLS)

export async function listBodyMetrics(userId: string): Promise<BodyMetric[]> {
  const { data, error } = await supabase
    .from('body_metrics')
    .select('id, measured_on, weight_kg, body_fat_pct, note, created_at')
    .eq('user_id', userId)
    .order('measured_on', { ascending: false })
    .limit(1000)
  if (error) throw error
  return (data ?? []).map((r) => ({ ...(r as BodyMetric), weight_kg: num(r.weight_kg), body_fat_pct: numOrNull(r.body_fat_pct) }))
}

/** One entry per day: saving a date that already has one replaces it. A DB trigger syncs profiles.weight_kg. */
export async function saveBodyMetric(userId: string, input: BodyMetricInput) {
  const { error } = await supabase.from('body_metrics').upsert({ user_id: userId, ...input }, { onConflict: 'user_id,measured_on' })
  if (error) throw error
}

export async function deleteBodyMetric(id: string) {
  const { error } = await supabase.from('body_metrics').delete().eq('id', id)
  if (error) throw error
}

export async function getGoalWeight(userId: string): Promise<number | null> {
  const { data, error } = await supabase.from('profiles').select('goal_weight_kg').eq('id', userId).single()
  if (error) throw error
  return numOrNull((data as { goal_weight_kg: unknown }).goal_weight_kg)
}

export async function setGoalWeight(userId: string, kg: number | null) {
  const { error } = await supabase.from('profiles').update({ goal_weight_kg: kg }).eq('id', userId)
  if (error) throw error
}

// ---------------------------------------------------------------- custom body measurements (waist, chest, …)

export async function listMeasurementCategories(userId: string): Promise<MeasurementCategory[]> {
  const { data, error } = await supabase.from('measurement_categories').select('id, name, unit, created_at').eq('user_id', userId).order('created_at')
  if (error) throw error
  return data as MeasurementCategory[]
}

export async function createMeasurementCategory(userId: string, name: string, unit: string): Promise<MeasurementCategory> {
  const { data, error } = await supabase.from('measurement_categories').insert({ user_id: userId, name: name.trim(), unit: unit.trim() }).select('id, name, unit, created_at').single()
  if (error) {
    if (error.code === '23505') throw new Error('You already track that measurement.')
    throw error
  }
  return data as MeasurementCategory
}

export async function deleteMeasurementCategory(id: string) {
  const { error } = await supabase.from('measurement_categories').delete().eq('id', id)
  if (error) throw error
}

export async function listMeasurements(userId: string): Promise<Measurement[]> {
  const { data, error } = await supabase.from('measurements').select('id, category_id, measured_on, value, note').eq('user_id', userId).order('measured_on').limit(5000)
  if (error) throw error
  return (data ?? []).map((m) => ({ ...(m as Measurement), value: num(m.value) }))
}

export async function saveMeasurement(userId: string, input: { category_id: string; measured_on: string; value: number }) {
  const { error } = await supabase.from('measurements').upsert({ user_id: userId, ...input }, { onConflict: 'category_id,measured_on' })
  if (error) throw error
}

export async function deleteMeasurement(id: string) {
  const { error } = await supabase.from('measurements').delete().eq('id', id)
  if (error) throw error
}

// ---------------------------------------------------------------- steps

export async function listSteps(userId: string, from: string, to: string): Promise<StepDay[]> {
  const { data, error } = await supabase.from('step_logs').select('log_date, steps').eq('user_id', userId).gte('log_date', from).lte('log_date', to).order('log_date')
  if (error) throw error
  return (data ?? []) as StepDay[]
}
