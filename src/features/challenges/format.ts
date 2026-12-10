import { Ionicons } from '@expo/vector-icons'
import type { ChallengeMetric, MonthlyUnit } from './types'

export type IconName = keyof typeof Ionicons.glyphMap
export const iconFor = (name: string, fallback: IconName = 'flag'): IconName => (name in Ionicons.glyphMap ? (name as IconName) : fallback)

const trim1 = (n: number) => String(Number(n.toFixed(1)))

/** Monthly challenge amounts: minutes as hours, kg as tonnes, the rest as counts. */
export function monthlyAmount(unit: MonthlyUnit, n: number) {
  if (unit === 'minutes') return `${trim1(n / 60)} h`
  if (unit === 'kg') return `${trim1(n / 1000)} t`
  return Math.round(n).toLocaleString()
}

export function monthlyProgress(unit: MonthlyUnit, progress: number, target: number) {
  if (unit === 'minutes' || unit === 'kg') return `${monthlyAmount(unit, Math.min(progress, target))} / ${monthlyAmount(unit, target)}`
  return `${Math.min(progress, target).toLocaleString()}/${target.toLocaleString()}`
}

/** 12_400 steps → "12.4k" */
export function metricAmount(metric: ChallengeMetric, n: number) {
  if (metric === 'steps' && n >= 1000) return `${trim1(n / 1000)}k`
  return Math.round(n).toLocaleString()
}

export const metricUnit = (metric: ChallengeMetric, n: number) =>
  metric === 'workouts' ? (n === 1 ? 'workout' : 'workouts') : metric === 'minutes' ? 'min' : 'steps'

/** "3 days left", "Starts in 2 days", "Finished". Upcoming start is derived from days_left and the window length. */
export function statusLine(status: 'upcoming' | 'active' | 'ended', daysLeft: number, startsOn: string, endsOn: string) {
  if (status === 'ended') return 'Finished'
  if (status === 'upcoming') {
    const span = Math.round((Date.parse(`${endsOn}T12:00:00Z`) - Date.parse(`${startsOn}T12:00:00Z`)) / 86_400_000)
    const d = daysLeft - span
    return d <= 1 ? 'Starts tomorrow' : `Starts in ${d} days`
  }
  return daysLeft === 0 ? 'Last day!' : daysLeft === 1 ? '1 day left' : `${daysLeft} days left`
}

/** YYYY-MM-DD plus n days (calendar maths, timezone-safe). */
export function addDays(ymd: string, n: number) {
  const d = new Date(`${ymd}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

export function shortDay(ymd: string) {
  return new Date(`${ymd}T12:00:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })
}
