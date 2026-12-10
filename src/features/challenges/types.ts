/** Shapes returned by the challenge RPCs (supabase/migrations/20260109000000_challenges.sql). */

export type MonthlyUnit = 'workouts' | 'minutes' | 'days' | 'kg' | 'cheers' | 'comments'

export interface MonthlyChallenge {
  slot: number
  key: string
  title: string
  icon: string
  unit: MonthlyUnit
  progress: number
  target: number
  done: boolean
  month_start: string
  month_end: string
  days_left: number
}

export type ChallengeMetric = 'workouts' | 'minutes' | 'steps'
export type ChallengeScope = 'per_member' | 'squad_total'
export type ChallengeStatus = 'upcoming' | 'active' | 'ended'

export interface SquadChallengeSummary {
  id: string
  name: string
  metric: ChallengeMetric
  scope: ChallengeScope
  target: number
  starts_on: string
  ends_on: string
  status: ChallengeStatus
  days_left: number
  total: number
  goal: number
  my_value: number
  members: number
  members_done: number
}

export interface BoardRow {
  user_id: string
  display_name: string
  avatar_url: string | null
  value: number
  done: boolean
  is_me: boolean
}

export interface SquadChallengeBoard {
  id: string
  squad_id: string
  name: string
  description: string | null
  metric: ChallengeMetric
  scope: ChallengeScope
  target: number
  starts_on: string
  ends_on: string
  created_by: string | null
  status: ChallengeStatus
  days_left: number
  members: number
  total: number
  goal: number
  members_done: number | null
  can_manage: boolean
  board: BoardRow[]
}

export interface NewSquadChallenge {
  squadId: string
  name: string
  description?: string
  metric: ChallengeMetric
  scope: ChallengeScope
  target: number
  startsOn: string
  endsOn: string
}

export interface ComebackStatus {
  applicable: boolean
  streak: number
  longest: number
  last_workout: string | null
  days_away: number | null
  week_goal: number
  week_days: number
  restart_target: number
  consistency_pct: number
  weeks: { week_start: string; days: number }[]
}

export const METRIC_LABELS: Record<ChallengeMetric, { label: string; unit: string; icon: 'barbell' | 'timer' | 'footsteps' }> = {
  workouts: { label: 'Workouts', unit: 'workouts', icon: 'barbell' },
  minutes: { label: 'Minutes', unit: 'min', icon: 'timer' },
  steps: { label: 'Steps', unit: 'steps', icon: 'footsteps' },
}
