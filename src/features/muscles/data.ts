import { colors } from '@/theme'
import { MUSCLES, type Muscle, type MuscleGroupKey, type MuscleMode, type MuscleStat } from './types'

export const MUSCLE_LABELS: Record<Muscle, string> = {
  chest: 'Chest',
  front_delts: 'Front delts',
  side_delts: 'Side delts',
  rear_delts: 'Rear delts',
  biceps: 'Biceps',
  triceps: 'Triceps',
  forearms: 'Forearms',
  abs: 'Abs',
  obliques: 'Obliques',
  lats: 'Lats',
  upper_back: 'Upper back',
  traps: 'Traps',
  lower_back: 'Lower back',
  glutes: 'Glutes',
  quads: 'Quads',
  hamstrings: 'Hamstrings',
  adductors: 'Adductors',
  calves: 'Calves',
}

export const isMuscle = (v: unknown): v is Muscle => typeof v === 'string' && (MUSCLES as readonly string[]).includes(v)

/** Body regions used for plain-language insights ("Your legs haven’t …"). */
export const REGIONS = [
  { key: 'chest', label: 'chest', plural: false, muscles: ['chest'] },
  { key: 'back', label: 'back', plural: false, muscles: ['lats', 'upper_back', 'traps', 'lower_back'] },
  { key: 'shoulders', label: 'shoulders', plural: true, muscles: ['front_delts', 'side_delts', 'rear_delts'] },
  { key: 'arms', label: 'arms', plural: true, muscles: ['biceps', 'triceps', 'forearms'] },
  { key: 'core', label: 'core', plural: false, muscles: ['abs', 'obliques'] },
  { key: 'legs', label: 'legs', plural: true, muscles: ['quads', 'hamstrings', 'glutes', 'adductors', 'calves'] },
] as const satisfies readonly { key: string; label: string; plural: boolean; muscles: readonly Muscle[] }[]

// Mirrors public.muscle_group_primary / muscle_group_secondary in the database.
const GROUP_PRIMARY: Record<MuscleGroupKey, Muscle[]> = {
  chest: ['chest'],
  back: ['lats', 'upper_back'],
  shoulders: ['front_delts', 'side_delts'],
  arms: ['biceps', 'triceps'],
  legs: ['quads', 'glutes', 'hamstrings'],
  core: ['abs'],
  full_body: ['quads', 'glutes', 'upper_back', 'front_delts'],
  cardio: [],
}
const GROUP_SECONDARY: Record<MuscleGroupKey, Muscle[]> = {
  chest: ['front_delts', 'triceps'],
  back: ['biceps', 'rear_delts', 'traps'],
  shoulders: ['rear_delts', 'triceps', 'traps'],
  arms: ['forearms'],
  legs: ['calves', 'adductors'],
  core: ['obliques'],
  full_body: ['hamstrings', 'abs', 'traps'],
  cardio: ['quads', 'calves'],
}

export interface ExerciseMuscleSource {
  muscle_group: string
  primary_muscles?: readonly string[] | null
  secondary_muscles?: readonly string[] | null
}

/**
 * Primary / secondary muscles for an exercise row (from the exercises table). Uses the fine-grained columns when
 * present and falls back to the coarse muscle_group mapping, exactly like the database does.
 */
export function musclesForExercise(ex: ExerciseMuscleSource): { primary: Muscle[]; secondary: Muscle[] } {
  const p = (ex.primary_muscles ?? []).filter(isMuscle)
  const s = (ex.secondary_muscles ?? []).filter(isMuscle)
  if (p.length || s.length) return { primary: p, secondary: s.filter((m) => !p.includes(m)) }
  const g = ex.muscle_group as MuscleGroupKey
  return { primary: [...(GROUP_PRIMARY[g] ?? [])], secondary: [...(GROUP_SECONDARY[g] ?? [])] }
}

/** Union of muscles across several exercises (e.g. a plan day) – primaries win over secondaries. */
export function musclesForExercises(list: readonly ExerciseMuscleSource[]): { primary: Muscle[]; secondary: Muscle[] } {
  const primary = new Set<Muscle>()
  const secondary = new Set<Muscle>()
  for (const ex of list) {
    const m = musclesForExercise(ex)
    m.primary.forEach((x) => primary.add(x))
    m.secondary.forEach((x) => secondary.add(x))
  }
  return { primary: [...primary], secondary: [...secondary].filter((m) => !primary.has(m)) }
}

// ---------------------------------------------------------------------------------------------------------------
// Colour scales
// ---------------------------------------------------------------------------------------------------------------
export const MUSCLE_IDLE = colors.muscleIdle

/** Stops (0–1) for each mode. Balance & last trained: grey → violet. Recovery: red → amber → green. */
export const RAMPS: Record<MuscleMode, { stops: number[]; colors: string[] }> = {
  balance: { stops: [0, 0.02, 0.5, 1], colors: [MUSCLE_IDLE, colors.muscleLow, colors.muscleMid, colors.accent] },
  last: { stops: [0, 0.02, 0.5, 1], colors: [MUSCLE_IDLE, colors.muscleLow, colors.muscleMid, colors.accent] },
  recovery: { stops: [0, 0.5, 1], colors: [colors.danger, colors.warning, colors.success] },
}

function hexToRgb(hex: string) {
  const n = parseInt(hex.slice(1), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

/** Colour for a 0–1 value on a mode's ramp (plain JS; BodyMap animates between these). */
export function rampColor(mode: MuscleMode, value: number): string {
  const { stops, colors } = RAMPS[mode]
  const v = Math.min(1, Math.max(0, Number.isFinite(value) ? value : 0))
  let i = 0
  while (i < stops.length - 2 && v > stops[i + 1]) i++
  const t = (v - stops[i]) / (stops[i + 1] - stops[i] || 1)
  const a = hexToRgb(colors[i])
  const b = hexToRgb(colors[i + 1])
  const c = a.map((x, k) => Math.round(x + (b[k] - x) * t))
  return `#${c.map((x) => x.toString(16).padStart(2, '0')).join('')}`
}

/** Days after which a muscle counts as "not trained recently" on the Last-trained scale. */
export const LAST_TRAINED_HORIZON = 14

/** 0–1 values for the body map from muscle_stats rows. */
export function valuesForMode(stats: readonly MuscleStat[], mode: MuscleMode): Partial<Record<Muscle, number>> {
  const out: Partial<Record<Muscle, number>> = {}
  const max = Math.max(0, ...stats.map((s) => s.sets))
  for (const s of stats) {
    if (mode === 'balance') out[s.muscle] = max > 0 ? s.sets / max : 0
    else if (mode === 'recovery') out[s.muscle] = s.recovery / 100
    else out[s.muscle] = s.daysSince === null ? 0 : Math.max(0, 1 - s.daysSince / LAST_TRAINED_HORIZON)
  }
  return out
}

export function daysAgoLabel(days: number | null): string {
  if (days === null) return 'Never'
  if (days <= 0) return 'Today'
  if (days === 1) return 'Yesterday'
  return `${days}d ago`
}

export const formatSets = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1))

// ---------------------------------------------------------------------------------------------------------------
// One-line recovery insight
// ---------------------------------------------------------------------------------------------------------------
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

/** A single plain-language sentence about what to train next, or null when there's nothing useful to say. */
export function pickRecoveryInsight(stats: readonly MuscleStat[]): string | null {
  if (!stats.length) return null
  const by = new Map(stats.map((s) => [s.muscle, s]))
  const regions = REGIONS.map((r) => {
    const rows = r.muscles.map((m) => by.get(m)).filter((x): x is MuscleStat => !!x)
    const days = rows.map((x) => x.daysSince).filter((d): d is number => d !== null)
    return {
      ...r,
      recovery: Math.min(100, ...rows.map((x) => x.recovery)),
      daysSince: days.length ? Math.min(...days) : null,
    }
  })
  if (regions.every((r) => r.daysSince === null)) return null

  // 1) Something is still beat up → point to the freshest alternatives.
  const tired = [...regions].sort((a, b) => a.recovery - b.recovery)[0]
  if (tired.recovery < 60) {
    const fresh = regions
      .filter((r) => r.key !== tired.key && r.recovery >= 80)
      .sort((a, b) => (b.daysSince ?? 999) - (a.daysSince ?? 999))
      .slice(0, 2)
      .map((r) => r.label)
    const verb = tired.plural ? 'are' : 'is'
    if (fresh.length === 2) return `${cap(tired.label)} ${verb} still recovering. Try ${fresh[0]} or ${fresh[1]} today.`
    if (fresh.length === 1) return `${cap(tired.label)} ${verb} still recovering. Try ${fresh[0]} today.`
    return `${cap(tired.label)} ${verb} still recovering. A lighter session or mobility work fits today.`
  }

  // 2) A region that has been ignored for a while.
  const neglected = [...regions].sort((a, b) => (b.daysSince ?? 999) - (a.daysSince ?? 999))[0]
  const verb = neglected.plural ? 'haven’t' : 'hasn’t'
  if (neglected.daysSince === null) return `Your ${neglected.label} ${verb} had any logged work yet. Time to change that.`
  if (neglected.daysSince >= 7) return `Your ${neglected.label} ${verb} had any work in ${neglected.daysSince} days.`

  // 3) All good.
  return `Everything’s recovered. Your ${neglected.label} ${neglected.plural ? 'are' : 'is'} next in line.`
}
