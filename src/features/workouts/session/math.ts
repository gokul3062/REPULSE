import type { ExerciseHistory, HistorySet } from '../types'
import type { SessionExercise, SessionSet } from './store'

/** Same maths as public.e1rm_epley_rir: reps in reserve count as extra reps to failure. Weight in any unit. */
export function e1rm(weight: number, reps: number, rir?: number | null): number | null {
  if (!(weight > 0) || !(reps >= 1)) return null
  return weight * (1 + (reps + (rir ?? 0)) / 30)
}

/** Stepper increments: 2.5 kg, or 5 lb when imperial. */
export const weightStep = (metric: boolean) => (metric ? 2.5 : 5)

/** Trims trailing zeros: 62.50 → "62.5", 60 → "60". */
export const fmtNum = (n: number) => String(Math.round(n * 100) / 100)

/** kg (database) → the member's unit, rounded to a quarter. */
export const fromKg = (kg: number, toKg: number) => Math.round((kg / toKg) * 4) / 4

export const RIR_OPTIONS = ['0', '1', '2', '3', '4', '5'] as const

export type Field = 'weight' | 'reps' | 'duration' | 'distance'

/** Last session's set that lines up with set #index (falls back to its last set). */
export function lastSetFor(history: ExerciseHistory | undefined, index: number): HistorySet | undefined {
  const sets = history?.last_sets ?? []
  return sets[index] ?? sets.at(-1)
}

/**
 * What a set shows when the member has typed nothing: the template target / progression suggestion first,
 * otherwise last time's numbers for that set.
 */
export function placeholderFor(set: SessionSet, index: number, field: Field, history: ExerciseHistory | undefined, toKg: number): string {
  const target = field === 'distance' ? undefined : set.target?.[field]
  if (target) return target
  const last = lastSetFor(history, index)
  if (!last) return ''
  if (field === 'weight') return last.weight_kg ? fmtNum(fromKg(last.weight_kg, toKg)) : ''
  if (field === 'reps') return last.reps != null ? String(last.reps) : ''
  if (field === 'duration') return last.duration_sec != null ? String(last.duration_sec) : ''
  return ''
}

/** Typed value, or the placeholder the tick would accept. */
export function effective(set: SessionSet, index: number, field: Field, history: ExerciseHistory | undefined, toKg: number): string {
  return set[field] || placeholderFor(set, index, field, history, toKg)
}

/** "Last: 60×8, 62.5×8, 62.5×7" (working sets; warm-ups marked W). */
export function lastLine(history: ExerciseHistory | undefined, toKg: number, distanceFactor = 1): string | null {
  const sets = history?.last_sets ?? []
  if (!sets.length) return null
  const parts = sets.map((s) => {
    const w = s.weight_kg ? fmtNum(fromKg(s.weight_kg, toKg)) : null
    const body =
      w && s.reps != null ? `${w}×${s.reps}`
      : s.reps != null ? `${s.reps} reps`
      : s.duration_sec != null ? `${s.distance_km ? `${fmtNum(s.distance_km / distanceFactor)} · ` : ''}${s.duration_sec}s`
      : w ?? '–'
    return `${s.is_warmup ? 'W ' : ''}${body}${s.rir != null ? ` @${fmtNum(s.rir)}` : ''}`
  })
  return `Last: ${parts.join(', ')}`
}

export interface SetVerdict {
  /** Completed working set that beat every earlier e1RM for this exercise. */
  record: boolean
  /** Not done yet, but the numbers shown would beat the best e1RM. */
  wouldBeat: boolean
  e1rmKg: number | null
}

/**
 * Walks the sets in order with a running best (history best, then each completed working set).
 * Only meaningful once the exercise has history; a first-ever session never shouts "Record!" on every set.
 */
export function verdicts(item: SessionExercise, history: ExerciseHistory | undefined, toKg: number): SetVerdict[] {
  let best = history?.best_e1rm_kg ?? null
  const hasBest = best != null && best > 0
  return item.sets.map((s, i) => {
    const w = Number(effective(s, i, 'weight', history, toKg)) * toKg
    const r = Number(effective(s, i, 'reps', history, toKg))
    const value = s.warmup || item.exercise.tracking !== 'weight_reps' ? null : e1rm(w, r, s.rir ? Number(s.rir) : 0)
    const beats = hasBest && value != null && best != null && value > best + 0.05
    if (s.done && value != null) {
      const out = { record: beats, wouldBeat: false, e1rmKg: value }
      if (best == null || value > best) best = value
      return out
    }
    return { record: false, wouldBeat: !s.done && beats, e1rmKg: value }
  })
}

/** Records set in this session, for the finish screen. */
export function sessionRecords(exercises: SessionExercise[], histories: Map<string, ExerciseHistory>, toKg: number) {
  const out: { name: string; weight: string; reps: string; e1rmKg: number; previousKg: number }[] = []
  for (const e of exercises) {
    const h = histories.get(e.exercise.id)
    const v = verdicts(e, h, toKg)
    let top: (typeof out)[number] | null = null
    e.sets.forEach((s, i) => {
      const verdict = v[i]
      if (!verdict.record || verdict.e1rmKg == null) return
      if (!top || verdict.e1rmKg > top.e1rmKg) {
        top = { name: e.exercise.name, weight: effective(s, i, 'weight', h, toKg), reps: effective(s, i, 'reps', h, toKg), e1rmKg: verdict.e1rmKg, previousKg: h?.best_e1rm_kg ?? 0 }
      }
    })
    if (top) out.push(top)
  }
  return out
}

const KG_PLATES = [25, 20, 15, 10, 5, 2.5, 1.25]
const LB_PLATES = [45, 35, 25, 10, 5, 2.5]

/** "Bar 20 kg · 20 + 10 + 2.5 per side". Null when there is nothing useful to say. */
export function plateMath(total: number, metric: boolean): string | null {
  const unit = metric ? 'kg' : 'lb'
  const bar = metric ? 20 : 45
  if (!(total > 0)) return null
  if (total < bar) return `Lighter than the ${bar} ${unit} bar`
  if (total === bar) return `Just the bar · ${bar} ${unit}`
  let side = (total - bar) / 2
  const plates: number[] = []
  for (const p of metric ? KG_PLATES : LB_PLATES) {
    while (side >= p - 1e-9 && plates.length < 12) {
      plates.push(p)
      side -= p
    }
  }
  const rest = Math.round(side * 100) / 100
  return `Bar ${bar} ${unit} · ${plates.map(fmtNum).join(' + ')} per side${rest > 0 ? ` (+${fmtNum(rest)} ${unit} left)` : ''}`
}

/** Done / planned sets and volume (kg) across the session. Planned volume uses the numbers shown on each set. */
export function sessionProgress(exercises: SessionExercise[], histories: Map<string, ExerciseHistory>, toKg: number) {
  let done = 0
  let total = 0
  let volumeKg = 0
  let plannedKg = 0
  for (const e of exercises) {
    const h = histories.get(e.exercise.id)
    e.sets.forEach((s, i) => {
      total++
      if (s.done) done++
      if (s.warmup || e.exercise.tracking !== 'weight_reps') return
      const v = (Number(effective(s, i, 'weight', h, toKg)) || 0) * (Number(effective(s, i, 'reps', h, toKg)) || 0) * toKg
      plannedKg += v
      if (s.done) volumeKg += v
    })
  }
  return { done, total, volumeKg, plannedKg }
}

/** Whole seconds since an epoch-ms start (inline set timer). Call from event handlers only. */
export const secondsSince = (startedAt: number) => String(Math.max(1, Math.round((Date.now() - startedAt) / 1000)))
