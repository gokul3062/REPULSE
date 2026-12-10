export interface Squad {
  id: string
  name: string
  description: string | null
  image_url: string | null
  cover_url: string | null
  created_by: string
  max_members: number
  weekly_workout_target: number
  weekly_step_target: number
  timezone: string
  rules: string | null
  archived_at: string | null
  created_at: string
  /** Kind-only mode: positive reactions only (wellbeing migration). */
  kind_mode?: boolean
  /** Shows a "no body photos" reminder when members post. */
  no_body_photos?: boolean
}

export interface NewSquad {
  name: string
  description?: string
  maxMembers: number
  weeklyWorkoutTarget: number
  weeklyStepTarget: number
  timezone: string
  rules?: string
}

export interface SquadMember {
  user_id: string
  role: 'admin' | 'member'
  joined_at: string
  display_name: string
  avatar_url: string | null
}
