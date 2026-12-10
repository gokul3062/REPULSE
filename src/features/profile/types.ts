export type Units = 'metric' | 'imperial'
export type ActivityLevel = 'starting' | 'occasional' | 'regular' | 'athlete'
export type ExperienceLevel = 'beginner' | 'intermediate' | 'advanced'
export type PreferredTime = 'morning' | 'afternoon' | 'evening' | 'night'

export interface Profile {
  id: string
  display_name: string
  username: string | null
  avatar_url: string | null
  bio: string | null
  phone: string | null
  date_of_birth: string | null
  fitness_goal: string | null
  units: Units
  timezone: string
  share_health_with_squad: boolean
  is_admin: boolean
  status: 'active' | 'suspended'
  onboarded_at: string | null
  created_at: string
  activity_level: ActivityLevel | null
  experience_level: ExperienceLevel | null
  preferred_workouts: string[]
  workout_days_per_week: number
  preferred_time: PreferredTime | null
  rest_days: number[]
  height_cm: number | null
  weight_kg: number | null
  daily_step_goal: number
}

export type ProfilePatch = Partial<
  Pick<Profile, | 'display_name'
    | 'avatar_url'
    | 'username'
    | 'bio'
    | 'phone'
    | 'date_of_birth'
    | 'fitness_goal'
    | 'units'
    | 'timezone'
    | 'share_health_with_squad'
    | 'onboarded_at'
    | 'activity_level'
    | 'experience_level'
    | 'preferred_workouts'
    | 'workout_days_per_week'
    | 'preferred_time'
    | 'rest_days'
    | 'height_cm'
    | 'weight_kg'
    | 'daily_step_goal'>
>

