export interface LeaderboardRow {
  user_id: string
  display_name: string
  avatar_url: string | null
  total_steps: number
  workouts: number
}

export type Period = 'today' | 'week' | 'month'
export type Metric = 'steps' | 'workouts'
