export interface LeaderboardRow {
  user_id: string
  display_name: string
  avatar_url: string | null
  total_steps: number
  workouts: number
}

export type Period = 'today' | 'week' | 'month'
export type Metric = 'steps' | 'workouts'
export type Mode = 'effort' | 'totals'

/**
 * squad_leaderboard_effort(): one row per member, scored against their own goals.
 * Members who hide their rank come back to others as `hidden` with every number (and user_id) null.
 */
export interface EffortRow {
  user_id: string | null
  display_name: string
  avatar_url: string | null
  is_me: boolean
  hidden: boolean
  workout_days: number | null
  /** Weekly goal after the floor (min 3). */
  workout_goal: number | null
  /** Workout days needed in this period (goal × active days ÷ 7). */
  workout_target: number | null
  workout_pct: number | null
  steps: number | null
  /** Daily goal after the floor (min 5,000). */
  step_goal: number | null
  step_target: number | null
  steps_pct: number | null
  /** Mean of workout_pct and steps_pct, each capped at 150. */
  score: number | null
  effort_rank: number | null
  steps_rank: number | null
  workouts_rank: number | null
}

/** "My standings" for one squad (steps this week, like the Home rank gap). */
export interface Standing {
  squadId: string
  squadName: string
  /** Not on the board: on a break today, or the board is empty. */
  away: boolean
  rank: number | null
  total: number
  lastRank: number | null
  /** Private: I hide my rank, so only I see this place. */
  hiddenFromOthers: boolean
  /** Person just above me (or just below when I lead) and the step gap. */
  rival: { name: string; gap: number; ahead: boolean } | null
}

/** squad_weekly_champions() */
export interface WeeklyChampions {
  week_start: string
  week_end: string
  steps_user_id: string | null
  steps_name: string | null
  steps_avatar: string | null
  steps: number | null
  workouts_user_id: string | null
  workouts_name: string | null
  workouts_avatar: string | null
  workout_days: number | null
}
