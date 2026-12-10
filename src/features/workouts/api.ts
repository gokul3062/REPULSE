import { localDate } from '@/lib/dates'
import { compressPhoto, uriToArrayBuffer } from '@/lib/image'
import { supabase } from '@/lib/supabase'
import type { WorkoutSession } from './session/store'
import type { Checkin, Exercise, NewCheckin } from './types'

const BUCKET = 'checkin-photos'

async function uploadPhoto(userId: string, photoUri: string): Promise<string> {
  const compressedUri = await compressPhoto(photoUri)
  const bytes = await uriToArrayBuffer(compressedUri)
  const path = `${userId}/${Date.now()}.jpg`
  const { error } = await supabase.storage.from(BUCKET).upload(path, bytes, { contentType: 'image/jpeg', upsert: false })
  if (error) throw error
  return path
}

/** Full workout: photo upload, then one DB transaction (check-in + exercises + sets). Server computes date & calories. */
export async function logWorkout(
  userId: string,
  input: { session: WorkoutSession; photoUri: string; caption?: string; gymName?: string; toKg: number; toKm: number },
): Promise<string> {
  const path = await uploadPhoto(userId, input.photoUri)
  const { session, toKg, toKm } = input
  const payload = {
    photo_path: path,
    category: session.category,
    caption: input.caption?.trim() || null,
    gym_name: input.gymName?.trim() || null,
    started_at: session.startedAt,
    ended_at: session.endedAt ?? new Date().toISOString(),
    distance_km: session.distance ? Math.round(Number(session.distance) * toKm * 100) / 100 : null,
    exercises: session.exercises
      .map((e) => ({
        exercise_id: e.exercise.id,
        notes: e.notes || null,
        sets: e.sets
          .filter((x) => x.done)
          .map((x) => ({
            reps: x.reps ? Number(x.reps) : null,
            weight_kg: x.weight ? Math.round(Number(x.weight) * toKg * 100) / 100 : null,
            duration_sec: x.duration ? Number(x.duration) : null,
            distance_km: x.distance ? Math.round(Number(x.distance) * toKm * 100) / 100 : null,
          })),
      }))
      .filter((e) => e.sets.length > 0),
  }
  const { data, error } = await supabase.rpc('log_workout', { payload })
  if (error) {
    await supabase.storage.from(BUCKET).remove([path])
    throw error
  }
  return data as string
}

/** Quick photo-only check-in (no exercise log). */
export async function createCheckin(userId: string, input: NewCheckin) {
  const path = await uploadPhoto(userId, input.photoUri)

  const now = new Date()
  const started = new Date(now.getTime() - (input.durationMin ?? 1) * 60_000)
  const { error } = await supabase.rpc('log_workout', {
    payload: {
      photo_path: path,
      category: input.category || 'Other',
      caption: input.caption || null,
      gym_name: input.gymName || null,
      started_at: started.toISOString(),
      ended_at: now.toISOString(),
      exercises: [],
    },
  })
  if (error) {
    await supabase.storage.from(BUCKET).remove([path]) // don't leave orphaned photos
    throw error
  }
}

/** Latest check-ins from me + squadmates (RLS filters). Photos come back as 1-hour signed URLs. */
export async function listFeed(limit = 30): Promise<Checkin[]> {
  const { data, error } = await supabase
    .from('workout_checkins')
    .select('*, profiles(display_name, avatar_url)')
    .order('created_at', { ascending: false })
    .limit(limit)
  if (error) throw error

  const rows = data as any[]
  const urlByPath = new Map<string, string>()
  if (rows.length) {
    const { data: signed } = await supabase.storage.from(BUCKET).createSignedUrls(rows.map((r) => r.photo_path), 60 * 60)
    signed?.forEach((s) => s.path && s.signedUrl && urlByPath.set(s.path, s.signedUrl))
  }

  return rows.map((r) => ({
    id: r.id,
    user_id: r.user_id,
    photo_path: r.photo_path,
    caption: r.caption,
    category: r.category,
    gym_name: r.gym_name,
    duration_min: r.duration_min,
    calories_kcal: r.calories_kcal,
    distance_km: r.distance_km,
    total_volume_kg: Number(r.total_volume_kg ?? 0),
    total_sets: r.total_sets ?? 0,
    is_sample: !!r.is_sample,
    local_date: r.local_date,
    created_at: r.created_at,
    display_name: r.profiles?.display_name ?? 'Member',
    avatar_url: r.profiles?.avatar_url ?? null,
    photo_url: urlByPath.get(r.photo_path) ?? null,
  }))
}

export async function getStreak(userId: string): Promise<number> {
  const { data, error } = await supabase.rpc('current_streak', { p_user: userId })
  if (error) throw error
  return (data as number) ?? 0
}

export async function hasCheckedInToday(userId: string): Promise<boolean> {
  const { count, error } = await supabase
    .from('workout_checkins')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', userId)
    .is('deleted_at', null)
    .eq('local_date', localDate())
  if (error) throw error
  return (count ?? 0) > 0
}

export async function listExercises(): Promise<Exercise[]> {
  const { data, error } = await supabase.from('exercises').select('*').order('name')
  if (error) throw error
  return data as Exercise[]
}

export async function createCustomExercise(userId: string, name: string, muscleGroup: Exercise['muscle_group']): Promise<Exercise> {
  const { data, error } = await supabase
    .from('exercises')
    .insert({ name: name.trim(), muscle_group: muscleGroup, equipment: 'none', tracking: muscleGroup === 'cardio' ? 'duration' : 'weight_reps', created_by: userId })
    .select()
    .single()
  if (error) throw error
  return data as Exercise
}

export async function deleteWorkout(id: string) {
  const { error } = await supabase.rpc('delete_workout', { p_id: id })
  if (error) throw error
}

export interface WeekSummary {
  days: string[] // local dates with at least one workout
  workouts: number
  minutes: number
  calories: number
}

/** My workouts in a date range (Mon–Sun by default) for the home hero + week strip. */
export async function getWeekSummary(userId: string, from: string, to: string): Promise<WeekSummary> {
  const { data, error } = await supabase
    .from('workout_checkins')
    .select('local_date, duration_min, calories_kcal')
    .eq('user_id', userId)
    .is('deleted_at', null)
    .gte('local_date', from)
    .lte('local_date', to)
  if (error) throw error
  const rows = data ?? []
  return {
    days: [...new Set(rows.map((r) => r.local_date as string))],
    workouts: rows.length,
    minutes: rows.reduce((a, r) => a + (r.duration_min ?? 0), 0),
    calories: rows.reduce((a, r) => a + (r.calories_kcal ?? 0), 0),
  }
}
