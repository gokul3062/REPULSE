/** Shapes returned by the engagement RPCs (supabase/migrations/20260108000000_engagement.sql). */
import { colors } from '@/theme'

export interface XpBreakdown {
  workouts: number
  streak: number
  steps: number
  cheers: number
  chat: number
  missions: number
}

export interface Progression {
  xp: number
  level: number
  level_name: string
  next_level_name: string
  xp_into_level: number
  xp_for_next: number
  today_xp: number
  totals: { workouts: number; minutes: number; kcal: number }
  breakdown: XpBreakdown
}

export interface Mission {
  slot: number
  key: string
  title: string
  icon: string
  progress: number
  target: number
  done: boolean
  xp: number
}

export interface StreakStatus {
  streak: number
  freezes: number
  freezes_earned: number
  trained_today: boolean
  rest_today: boolean
  today: string
  day_ends_at: string
  saveable_streak: number
  can_freeze: boolean
  week_streak: number
  week_goal: number
  week_days: number
}

export interface PrimarySquad {
  id: string
  name: string
}

export interface PulseMember {
  user_id: string
  display_name: string
  avatar_url: string | null
  trained_today: boolean
  nudged_by_me: boolean
  is_me: boolean
}

export interface SquadGoal {
  squad_id: string
  name: string
  members: number
  week_start: string
  week_end: string
  workout_days: number
  workout_target: number
  steps: number
  step_target: number
}

export interface RankGap {
  rank: number
  total: number
  lastRank: number | null
  /** The member just above me (or just below when I lead). */
  rival: { name: string; steps: number } | null
  gapSteps: number
  leading: boolean
}

export interface Nudge {
  id: string
  from_user: string
  display_name: string
  avatar_url: string | null
  squad_id: string
  created_at: string
}

export interface RecoveryInsight {
  muscle_group: string
  last_date: string
  days: number
}

/** Level ladder shown in the Level sheet (mirrors public.level_name). */
export const LEVEL_TIERS = [
  { from: 1, name: 'Rookie' },
  { from: 3, name: 'Regular' },
  { from: 5, name: 'Grinder' },
  { from: 8, name: 'Machine' },
  { from: 11, name: 'Beast' },
  { from: 15, name: 'Titan' },
  { from: 20, name: 'Legend' },
  { from: 30, name: 'Mythic' },
] as const

/** Week-streak medals (consecutive weeks hitting the personal weekly target). */
export const WEEK_MEDALS = [
  { weeks: 4, name: 'Bronze', color: colors.bronze },
  { weeks: 12, name: 'Silver', color: colors.silver },
  { weeks: 26, name: 'Gold', color: colors.gold },
  { weeks: 52, name: 'Platinum', color: colors.platinum },
  { weeks: 104, name: 'Diamond', color: colors.accent },
] as const
