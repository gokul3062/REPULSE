import type { ExerciseFilter, LibraryExercise } from './types'

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()

/** Search index built once per list (cheap to keep in a useMemo next to the query data). */
export function searchIndex(list: readonly LibraryExercise[]): Map<string, string> {
  return new Map(list.map((e) => [e.id, norm(e.name)]))
}

/** Client-side filtering of the cached library. Name matches every search word; prefix matches rank first. */
export function filterExercises(list: readonly LibraryExercise[], f: ExerciseFilter, index: Map<string, string>, userId?: string): LibraryExercise[] {
  const words = norm(f.query).split(' ').filter(Boolean)
  const out: LibraryExercise[] = []
  const front: LibraryExercise[] = []
  for (const e of list) {
    if (f.part === 'mine' ? !(userId && e.created_by === userId) : f.part && e.muscle_group !== f.part) continue
    if (f.muscle && !e.primary_muscles.includes(f.muscle) && !e.secondary_muscles.includes(f.muscle)) continue
    if (f.equipment && e.equipment !== f.equipment) continue
    if (f.level && e.level !== f.level) continue
    if (f.category && e.category !== f.category) continue
    if (words.length) {
      const name = index.get(e.id) ?? norm(e.name)
      if (!words.every((w) => name.includes(w))) continue
      if (name.startsWith(words[0])) {
        front.push(e)
        continue
      }
    }
    out.push(e)
  }
  // Primary movers first when browsing by muscle.
  if (f.muscle) {
    const m = f.muscle
    const byPrimary = (a: LibraryExercise, b: LibraryExercise) => Number(b.primary_muscles.includes(m)) - Number(a.primary_muscles.includes(m))
    front.sort(byPrimary)
    out.sort(byPrimary)
  }
  return front.length ? [...front, ...out] : out
}

/** Number of sheet facets in use (for the filter button badge). */
export const activeFacets = (f: ExerciseFilter) => [f.muscle, f.equipment, f.level, f.category].filter(Boolean).length

/** "Related": shares a primary muscle, similar equipment, same group; pictures preferred. */
export function relatedExercises(ex: LibraryExercise, list: readonly LibraryExercise[], limit = 6): LibraryExercise[] {
  const scored: { e: LibraryExercise; s: number }[] = []
  for (const e of list) {
    if (e.id === ex.id) continue
    const shared = e.primary_muscles.filter((m) => ex.primary_muscles.includes(m)).length
    if (!shared && e.muscle_group !== ex.muscle_group) continue
    let s = shared * 3
    if (e.primary_muscles[0] && e.primary_muscles[0] === ex.primary_muscles[0]) s += 2
    if (e.equipment === ex.equipment) s += 2
    if (e.muscle_group === ex.muscle_group) s += 1
    if (e.level && e.level === ex.level) s += 0.5
    if (e.images.length || e.photo_url) s += 1
    scored.push({ e, s })
  }
  return scored
    .sort((a, b) => b.s - a.s || a.e.name.localeCompare(b.e.name))
    .slice(0, limit)
    .map((x) => x.e)
}
