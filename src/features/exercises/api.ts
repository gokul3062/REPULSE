import { compressPhoto, uriToArrayBuffer } from '@/lib/image'
import { supabase } from '@/lib/supabase'
import type { ExerciseDetail, LibraryExercise, NewExercise } from './types'

const BUCKET = 'exercise-photos'
/** Columns for the grid / pickers / filters. Steps and long text are fetched per exercise. */
const LIST_COLUMNS = 'id, name, muscle_group, equipment, tracking, created_by, level, category, images, primary_muscles, secondary_muscles, photo_path'
const DETAIL_COLUMNS = `${LIST_COLUMNS}, instructions, steps, force, mechanic, source`
const PAGE = 1000 // PostgREST max_rows
/** Signed photo URLs outlive the list's staleTime (see hooks.ts). */
const SIGN_SECONDS = 12 * 60 * 60

async function signPhotos(paths: string[]): Promise<Map<string, string>> {
  const out = new Map<string, string>()
  if (!paths.length) return out
  const { data } = await supabase.storage.from(BUCKET).createSignedUrls(paths, SIGN_SECONDS)
  data?.forEach((s) => s.path && s.signedUrl && out.set(s.path, s.signedUrl))
  return out
}

function toLibrary<T extends Record<string, any>>(r: T, urls: Map<string, string>) {
  return {
    ...r,
    images: r.images ?? [],
    primary_muscles: r.primary_muscles ?? [],
    secondary_muscles: r.secondary_muscles ?? [],
    photo_url: r.photo_path ? (urls.get(r.photo_path) ?? null) : null,
  }
}

/** The whole library I can see (built-in + my own + squad-shared customs), A→Z. Paged past PostgREST's row cap. */
export async function listLibrary(): Promise<LibraryExercise[]> {
  const rows: any[] = []
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabase.from('exercises').select(LIST_COLUMNS).order('name').order('id').range(from, from + PAGE - 1)
    if (error) throw error
    rows.push(...(data ?? []))
    if (!data || data.length < PAGE) break
  }
  const urls = await signPhotos(rows.filter((r) => r.photo_path).map((r) => r.photo_path))
  return rows.map((r) => toLibrary(r, urls) as LibraryExercise)
}

export async function getExercise(id: string): Promise<ExerciseDetail | null> {
  const { data, error } = await supabase.from('exercises').select(DETAIL_COLUMNS).eq('id', id).maybeSingle()
  if (error) throw error
  if (!data) return null
  const r = data as any
  const urls = await signPhotos(r.photo_path ? [r.photo_path] : [])
  return { ...toLibrary(r, urls), steps: r.steps ?? [] } as ExerciseDetail
}

/** Custom exercise: optional photo upload first (own folder), then the row. Cleans up the photo if the insert fails. */
export async function createExercise(userId: string, input: NewExercise): Promise<LibraryExercise> {
  let photoPath: string | null = null
  if (input.photoUri) {
    const bytes = await uriToArrayBuffer(await compressPhoto(input.photoUri, 900))
    photoPath = `${userId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`
    const { error } = await supabase.storage.from(BUCKET).upload(photoPath, bytes, { contentType: 'image/jpeg', upsert: false })
    if (error) throw error
  }
  const { data, error } = await supabase
    .from('exercises')
    .insert({
      name: input.name.trim(),
      muscle_group: input.muscleGroup,
      equipment: input.equipment,
      tracking: input.tracking,
      primary_muscles: input.primary,
      secondary_muscles: input.secondary.filter((m) => !input.primary.includes(m)),
      created_by: userId,
      photo_path: photoPath,
    })
    .select(LIST_COLUMNS)
    .single()
  if (error) {
    if (photoPath) await supabase.storage.from(BUCKET).remove([photoPath])
    if (error.code === '23505') throw new Error('You already have an exercise with that name.')
    throw error
  }
  const urls = await signPhotos(photoPath ? [photoPath] : [])
  return toLibrary(data as any, urls) as LibraryExercise
}
