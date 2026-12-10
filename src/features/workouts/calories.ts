import { WORKOUT_CATEGORIES } from './types'

/** kcal = MET × body weight (kg) × hours. Shown as an estimate everywhere. */
export function estimateCalories(category: string | null | undefined, weightKg: number | null | undefined, minutes: number) {
  const met = WORKOUT_CATEGORIES.find((c) => c.value === category)?.met ?? 5
  return Math.round(met * (weightKg || 70) * (minutes / 60))
}

export function formatDuration(totalSeconds: number) {
  const h = Math.floor(totalSeconds / 3600)
  const m = Math.floor((totalSeconds % 3600) / 60)
  const s = Math.floor(totalSeconds % 60)
  const mm = String(m).padStart(h ? 2 : 1, '0')
  const ss = String(s).padStart(2, '0')
  return h ? `${h}:${mm}:${ss}` : `${mm}:${ss}`
}
