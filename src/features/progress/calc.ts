import { localDate } from '@/lib/dates'
import type { ActivityRow, BodyMetric, Period, Totals } from './types'

// ---------------------------------------------------------------- dates (YYYY-MM-DD in the device timezone)

export const parseDate = (s: string) => {
  const [y, m, d] = s.split('-').map(Number)
  return new Date(y, m - 1, d)
}
export const addDays = (s: string, n: number) => {
  const d = parseDate(s)
  d.setDate(d.getDate() + n)
  return localDate(d)
}
/** 0 = Monday … 6 = Sunday (same convention as profiles.rest_days). */
export const weekdayIndex = (s: string) => (parseDate(s).getDay() + 6) % 7
export const mondayOf = (s: string) => addDays(s, -weekdayIndex(s))
export const daysBetween = (a: string, b: string) => Math.round((parseDate(b).getTime() - parseDate(a).getTime()) / 86_400_000)

export const fmtDay = (s: string) => parseDate(s).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })
export const fmtShort = (s: string) => parseDate(s).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })
export const fmtMonth = (year: number, month: number) => new Date(year, month, 1).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })

export function relativeDay(s: string, today: string) {
  const diff = daysBetween(s, today)
  if (diff === 0) return 'Today'
  if (diff === 1) return 'Yesterday'
  return fmtDay(s)
}

// ---------------------------------------------------------------- activity periods (rolling windows → fair comparisons)

export interface Bucket {
  key: string
  from: string
  to: string
  label: string
}

export interface PeriodWindow {
  from: string
  to: string
  prevFrom: string
  prevTo: string
  buckets: Bucket[]
  caption: string
}

/** Week = last 7 days, Month = last 30 days (one bar per day); Year = last 52 weeks (one bar per Monday-week). */
export function periodWindow(period: Period, today: string): PeriodWindow {
  if (period === 'year') {
    const lastMonday = mondayOf(today)
    const buckets: Bucket[] = []
    let lastLabelled = -99
    for (let i = 51; i >= 0; i--) {
      const from = addDays(lastMonday, -7 * i)
      const to = addDays(from, 6)
      const idx = 51 - i
      const d = parseDate(from)
      const monthStart = d.getDate() <= 7
      const label = monthStart && idx - lastLabelled >= 8 ? d.toLocaleDateString(undefined, { month: 'short' }) : ''
      if (label) lastLabelled = idx
      buckets.push({ key: from, from, to, label })
    }
    const from = buckets[0].from
    return { from, to: today, prevFrom: addDays(from, -364), prevTo: addDays(from, -1), buckets, caption: 'Last 52 weeks' }
  }
  const n = period === 'week' ? 7 : 30
  const from = addDays(today, -(n - 1))
  const buckets: Bucket[] = Array.from({ length: n }, (_, i) => {
    const d = addDays(from, i)
    const label = period === 'week' ? parseDate(d).toLocaleDateString(undefined, { weekday: 'short' }) : (n - 1 - i) % 7 === 0 ? String(parseDate(d).getDate()) : ''
    return { key: d, from: d, to: d, label }
  })
  return { from, to: today, prevFrom: addDays(from, -n), prevTo: addDays(from, -1), buckets, caption: period === 'week' ? 'Last 7 days' : 'Last 30 days' }
}

export function totals(rows: ActivityRow[], from: string, to: string): Totals {
  const t: Totals = { workouts: 0, minutes: 0, kcal: 0, volumeKg: 0, distanceKm: 0 }
  for (const r of rows) {
    if (r.local_date < from || r.local_date > to) continue
    t.workouts++
    t.minutes += r.duration_min
    t.kcal += r.calories_kcal
    t.volumeKg += r.total_volume_kg
    t.distanceKm += r.distance_km
  }
  return t
}

/** Minutes and workout count per bucket. */
export function bucketize(rows: ActivityRow[], buckets: Bucket[]) {
  return buckets.map((b) => {
    const t = totals(rows, b.from, b.to)
    return { ...b, minutes: t.minutes, workouts: t.workouts }
  })
}

/** Minutes trained per day, for heatmaps. */
export function minutesByDay(rows: ActivityRow[]) {
  const out: Record<string, number> = {}
  for (const r of rows) out[r.local_date] = (out[r.local_date] ?? 0) + Math.max(1, r.duration_min)
  return out
}

/** Relative change; null when there is nothing to compare with. */
export function pctChange(cur: number, prev: number): number | null {
  if (prev <= 0) return null
  return Math.round(((cur - prev) / prev) * 100)
}

// ---------------------------------------------------------------- body

/** Weight change across the last `days` days: latest entry vs the entry closest to (on or before) the window start. */
export function weightChange(entries: BodyMetric[], today: string, days = 30) {
  if (entries.length < 2) return null
  const asc = [...entries].sort((a, b) => (a.measured_on < b.measured_on ? -1 : 1))
  const latest = asc[asc.length - 1]
  const start = addDays(today, -days)
  const before = asc.filter((e) => e.measured_on <= start)
  const base = before.length ? before[before.length - 1] : asc[0]
  if (base.id === latest.id) return null
  return { from: base, to: latest, deltaKg: Math.round((latest.weight_kg - base.weight_kg) * 10) / 10 }
}

/** 'good' when the weight moved toward the goal weight (or the fitness goal's direction), 'bad' away, else 'neutral'. */
export function weightTrendTone(deltaKg: number, currentKg: number, goalKg: number | null, fitnessGoal: string | null): 'good' | 'bad' | 'neutral' {
  if (Math.abs(deltaKg) < 0.05) return 'neutral'
  let wantDown: boolean | null = null
  if (goalKg != null) {
    const before = currentKg - deltaKg
    if (Math.abs(before - goalKg) < 0.05) return 'neutral'
    wantDown = before > goalKg
  } else if (fitnessGoal === 'lose_weight') wantDown = true
  else if (fitnessGoal === 'build_muscle') wantDown = false
  if (wantDown == null) return 'neutral'
  return deltaKg < 0 === wantDown ? 'good' : 'bad'
}

/** BMI = kg / m². */
export function bmi(weightKg: number | null, heightCm: number | null) {
  if (!weightKg || !heightCm) return null
  const m = heightCm / 100
  return Math.round((weightKg / (m * m)) * 10) / 10
}

export function bmiCategory(v: number) {
  if (v < 18.5) return 'Underweight'
  if (v < 25) return 'Healthy range'
  if (v < 30) return 'Overweight'
  return 'Obese range'
}

// ---------------------------------------------------------------- playful equivalences for the hero

const WEIGHTS: [string, string, number][] = [
  ['grand piano', 'grand pianos', 400],
  ['car', 'cars', 1500],
  ['African elephant', 'African elephants', 6000],
  ['T. rex', 'T. rexes', 8000],
  ['blue whale', 'blue whales', 150_000],
  ['Eiffel Tower', 'Eiffel Towers', 7_300_000],
]

const DURATIONS: [string, string, number][] = [
  ['sitcom episode', 'sitcom episodes', 22],
  ['feature film', 'feature films', 120],
  ['London → New York flight', 'London → New York flights', 480],
  ['full day', 'full days', 1440],
]

function equivalence(value: number, table: [string, string, number][]) {
  if (value <= 0) return null
  let pick = table[0]
  for (const row of table) if (value >= row[2]) pick = row
  const n = value / pick[2]
  const shown = n >= 10 ? Math.round(n).toLocaleString() : n.toFixed(1).replace(/\.0$/, '')
  return `${shown} ${shown === '1' ? pick[0] : pick[1]}`
}

export const liftedEquivalence = (kg: number) => equivalence(kg, WEIGHTS)
export const minutesEquivalence = (min: number) => equivalence(min, DURATIONS)
