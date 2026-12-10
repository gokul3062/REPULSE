import type { EffortRow, Metric, Mode } from '../types'

/** Which ranking a list shows: effort score, raw steps or raw workout days. */
export type Board = 'effort' | Metric

export const boardOf = (mode: Mode, metric: Metric): Board => (mode === 'effort' ? 'effort' : metric)

export const rankOf = (r: EffortRow, b: Board) => (b === 'effort' ? r.effort_rank : b === 'steps' ? r.steps_rank : r.workouts_rank)

const oneDecimal = (n: number) => (Math.round(n * 10) / 10).toLocaleString(undefined, { maximumFractionDigits: 1 })

/** Main number for a row. */
export function valueOf(r: EffortRow, b: Board): string {
  if (b === 'effort') return `${r.score ?? 0}%`
  if (b === 'steps') return (r.steps ?? 0).toLocaleString()
  return String(r.workout_days ?? 0)
}

export const unitOf = (b: Board) => (b === 'effort' ? 'of goal' : b === 'steps' ? 'steps' : 'workout days')

/** Small explainer under a name (effort only): "3/4 days · 82% steps". */
export function detailOf(r: EffortRow, b: Board): string | null {
  if (b !== 'effort' || r.hidden) return null
  return `${r.workout_days ?? 0}/${oneDecimal(r.workout_target ?? 0)} days · ${r.steps_pct ?? 0}% steps`
}

/** Ranked rows (visible to me) sorted by place, then the hidden ones. */
export function order(rows: EffortRow[], b: Board) {
  const ranked = rows.filter((r) => rankOf(r, b) != null).sort((x, y) => (rankOf(x, b) as number) - (rankOf(y, b) as number))
  const hidden = rows.filter((r) => rankOf(r, b) == null)
  return { ranked, hidden }
}
