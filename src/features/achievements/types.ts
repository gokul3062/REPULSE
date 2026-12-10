/** Shapes returned by the achievement RPCs (supabase/migrations/20260109000000_challenges.sql). */
import { colors } from '@/theme'

export type Tier = 'bronze' | 'silver' | 'gold' | 'legend'

export interface Achievement {
  key: string
  name: string
  description: string
  /** Ionicons glyph name ('help' while a hidden badge is still secret). */
  icon: string
  tier: Tier
  hidden: boolean
  progressive: boolean
  repeatable: boolean
  sort: number
  /** 0–100 */
  progress: number
  value: number
  target: number
  earned_at: string | null
  context: { value?: number; target?: number; on?: string; count?: number; last_on?: string; longest_gap_days?: number }
}

/** An earned badge of any member (member_achievements). */
export interface EarnedAchievement {
  key: string
  name: string
  description: string
  icon: string
  tier: Tier
  earned_at: string
  context: Achievement['context']
}

export const TIER_COLORS: Record<Tier, string> = {
  bronze: colors.bronze,
  silver: colors.silver,
  gold: colors.gold,
  legend: colors.accent,
}

export const TIER_LABELS: Record<Tier, string> = { bronze: 'Bronze', silver: 'Silver', gold: 'Gold', legend: 'Legend' }

/** Cabinet shelves, in display order. */
export const GROUPS = [
  { id: 'milestones', title: 'Milestones', test: (k: string) => k.startsWith('workouts_') },
  { id: 'streaks', title: 'Streaks', test: (k: string) => k.startsWith('streak_') || k === 'weekend_warrior' },
  { id: 'lifting', title: 'Lifting', test: (k: string) => k.startsWith('volume_') || k === 'first_pr' },
  { id: 'moments', title: 'Moments', test: (k: string) => ['early_bird', 'night_owl', 'new_year', 'comeback'].includes(k) },
  { id: 'squad', title: 'Squad', test: (k: string) => k === 'squad_player' },
] as const
