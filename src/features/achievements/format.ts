import { Ionicons } from '@expo/vector-icons'
import type { Achievement } from './types'

export type IconName = keyof typeof Ionicons.glyphMap

export const iconFor = (name: string, fallback: IconName = 'ribbon'): IconName => (name in Ionicons.glyphMap ? (name as IconName) : fallback)

const isVolume = (key: string) => key.startsWith('volume_')

/** 12_400 kg → "12.4 t"; other metrics are plain counts. */
export function formatAmount(key: string, n: number) {
  if (isVolume(key)) {
    const t = n / 1000
    return `${t >= 100 ? Math.round(t) : Number(t.toFixed(1))} t`
  }
  return Math.round(n).toLocaleString()
}

/** "3 of 7 days", "12.4 t of 20 t", … for a locked progressive badge. */
export function progressLine(a: Achievement) {
  const unit = a.key.startsWith('streak_') ? ' days' : a.key === 'weekend_warrior' ? ' weekends' : a.key.startsWith('workouts_') ? ' workouts' : a.key === 'squad_player' ? ' cheers' : ''
  if (isVolume(a.key)) return `${formatAmount(a.key, a.value)} of ${formatAmount(a.key, a.target)}`
  return `${formatAmount(a.key, Math.min(a.value, a.target))} of ${formatAmount(a.key, a.target)}${unit}`
}

/** "12 Mar 2026" */
export function formatDay(iso: string) {
  const d = new Date(iso.length === 10 ? `${iso}T12:00:00` : iso)
  return d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })
}
