import { localDate } from '@/lib/dates'
import { compressPhoto, uriToArrayBuffer } from '@/lib/image'
import { supabase } from '@/lib/supabase'
import type { WorkoutSession } from './session/store'
import type { Checkin, Exercise, ExerciseHistory, Feel, FeedCursor, FeedPage, HistorySet, NewCheckin, ReactionCount, WorkoutDetail, WorkoutEdit } from './types'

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
  input: { session: WorkoutSession; photoUri: string; caption?: string; gymName?: string; toKg: number; toKm: number; feel?: Feel | null },
): Promise<string> {
  const path = await uploadPhoto(userId, input.photoUri)
  const { session, toKg, toKm } = input
  const payload = {
    photo_path: path,
    category: session.category,
    caption: input.caption?.trim() || null,
    gym_name: input.gymName?.trim() || null,
    feel: input.feel ?? null,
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
            rir: x.rir ? Number(x.rir) : null,
            is_warmup: !!x.warmup,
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

export const FEED_PAGE_SIZE = 15

/** Signs photo paths in one request (1-hour URLs). */
async function signPhotos(paths: string[]): Promise<Map<string, string>> {
  const urlByPath = new Map<string, string>()
  if (paths.length) {
    const { data: signed } = await supabase.storage.from(BUCKET).createSignedUrls(paths, 60 * 60)
    signed?.forEach((s) => s.path && s.signedUrl && urlByPath.set(s.path, s.signedUrl))
  }
  return urlByPath
}

function toCheckin(r: any, urlByPath: Map<string, string>): Checkin {
  return {
    id: r.id,
    user_id: r.user_id,
    photo_path: r.photo_path,
    caption: r.caption,
    category: r.category,
    gym_name: r.gym_name,
    duration_min: r.duration_min,
    calories_kcal: r.calories_kcal,
    distance_km: r.distance_km == null ? null : Number(r.distance_km),
    total_volume_kg: Number(r.total_volume_kg ?? 0),
    total_sets: r.total_sets ?? 0,
    is_sample: !!r.is_sample,
    local_date: r.local_date,
    created_at: r.created_at,
    display_name: r.display_name ?? r.profiles?.display_name ?? 'Member',
    avatar_url: r.avatar_url ?? r.profiles?.avatar_url ?? null,
    photo_url: urlByPath.get(r.photo_path) ?? null,
  }
}

/**
 * One page of check-ins from me + squadmates (RLS filters), newest first, with reaction counts, my reactions
 * and comment counts. Cursor = (created_at, id) of the previous page's last item. `squadId` narrows to one squad.
 */
export async function listFeed({ cursor, squadId }: { cursor?: FeedCursor | null; squadId?: string } = {}): Promise<FeedPage> {
  const { data, error } = await supabase.rpc('feed_page', {
    p_before: cursor?.created_at ?? null,
    p_before_id: cursor?.id ?? null,
    p_limit: FEED_PAGE_SIZE,
    p_squad: squadId ?? null,
  })
  if (error) throw error

  const rows = (data ?? []) as any[]
  const urlByPath = await signPhotos(rows.map((r) => r.photo_path))
  const items = rows.map((r) => ({
    ...toCheckin(r, urlByPath),
    reactions: ((r.reactions ?? []) as ReactionCount[]).map((x) => ({ emoji: x.emoji, count: Number(x.count) })),
    my_reactions: (r.my_reactions ?? []) as string[],
    comment_count: Number(r.comment_count ?? 0),
  }))
  const last = rows[rows.length - 1]
  return { items, next: rows.length === FEED_PAGE_SIZE && last ? { created_at: last.created_at, id: last.id } : null }
}

/** Full workout for the detail screen: check-in + exercises (with names) + sets. Null if missing / not visible. */
export async function getWorkout(id: string): Promise<WorkoutDetail | null> {
  const { data, error } = await supabase
    .from('workout_checkins')
    .select(
      '*, profiles!workout_checkins_user_id_fkey(display_name, avatar_url), workout_exercises(id, exercise_id, position, notes, exercise_name, workout_sets(id, set_number, reps, weight_kg, duration_sec, distance_km, rir, is_warmup))',
    )
    .eq('id', id)
    .is('deleted_at', null)
    .maybeSingle()
  if (error) throw error
  if (!data) return null
  const r = data as any
  const urlByPath = await signPhotos([r.photo_path])
  return {
    ...toCheckin(r, urlByPath),
    started_at: r.started_at,
    ended_at: r.ended_at,
    feel: r.feel ?? null,
    exercises: ((r.workout_exercises ?? []) as any[])
      .sort((a, b) => a.position - b.position)
      .map((e) => ({
        id: e.id,
        exercise_id: e.exercise_id,
        position: e.position,
        name: e.exercise_name ?? 'Exercise',
        notes: e.notes,
        sets: ((e.workout_sets ?? []) as any[])
          .sort((a, b) => a.set_number - b.set_number)
          .map((s) => ({
            id: s.id,
            set_number: s.set_number,
            reps: s.reps,
            weight_kg: s.weight_kg == null ? null : Number(s.weight_kg),
            duration_sec: s.duration_sec,
            distance_km: s.distance_km == null ? null : Number(s.distance_km),
            rir: s.rir == null ? null : Number(s.rir),
            is_warmup: !!s.is_warmup,
          })),
      })),
  }
}

const numOrNull = (v: unknown) => (v == null ? null : Number(v))

/** My last session's sets for one exercise + my best e1RM / weight (warm-ups excluded). */
export async function getExerciseHistory(exerciseId: string): Promise<ExerciseHistory> {
  const { data, error } = await supabase.rpc('exercise_history', { p_exercise: exerciseId }).maybeSingle()
  if (error) throw error
  const r = (data ?? {}) as any
  return {
    last_date: r.last_date ?? null,
    last_sets: ((r.last_sets ?? []) as any[]).map(
      (s): HistorySet => ({
        reps: s.reps ?? null,
        weight_kg: numOrNull(s.weight_kg),
        duration_sec: s.duration_sec ?? null,
        distance_km: numOrNull(s.distance_km),
        rir: numOrNull(s.rir),
        is_warmup: !!s.is_warmup,
      }),
    ),
    best_e1rm_kg: numOrNull(r.best_e1rm_kg),
    best_weight_kg: numOrNull(r.best_weight_kg),
  }
}

/** Owner-only edit within 7 days (server enforces both; the workout day never changes). */
export async function updateWorkout(id: string, edit: WorkoutEdit) {
  const { error } = await supabase.rpc('update_workout', { p_id: id, payload: edit })
  if (error) throw error
}

export async function setWorkoutFeel(id: string, feel: Feel | null) {
  const { error } = await supabase.rpc('set_workout_feel', { p_id: id, p_feel: feel })
  if (error) throw error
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
