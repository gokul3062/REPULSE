import type { Ionicons } from '@expo/vector-icons'
import type { ActivityLevel, ExperienceLevel, PreferredTime } from '@/features/profile/types'

type IconName = keyof typeof Ionicons.glyphMap
type Option<T extends string> = { value: T; title: string; subtitle?: string; icon?: IconName }

export const GOALS: Option<string>[] = [
  { value: 'build_muscle', title: 'Build muscle', subtitle: 'Get bigger and stronger', icon: 'barbell' },
  { value: 'lose_weight', title: 'Lose weight', subtitle: 'Burn fat, feel lighter', icon: 'flame' },
  { value: 'get_stronger', title: 'Get stronger', subtitle: 'Lift heavier, move better', icon: 'fitness' },
  { value: 'endurance', title: 'Improve endurance', subtitle: 'Run longer, recover faster', icon: 'pulse' },
  { value: 'consistency', title: 'Stay consistent', subtitle: 'Build the habit and keep it', icon: 'calendar' },
  { value: 'general', title: 'General fitness', subtitle: 'Feel good, stay healthy', icon: 'heart' },
]

export const ACTIVITY: Option<ActivityLevel>[] = [
  { value: 'starting', title: 'Just getting started', subtitle: 'Rarely work out right now', icon: 'leaf' },
  { value: 'occasional', title: 'Occasionally', subtitle: '1–2 workouts a week', icon: 'walk' },
  { value: 'regular', title: 'Regularly', subtitle: '3–4 workouts a week', icon: 'bicycle' },
  { value: 'athlete', title: 'Training hard', subtitle: '5+ workouts a week', icon: 'rocket' },
]

export const EXPERIENCE: Option<ExperienceLevel>[] = [
  { value: 'beginner', title: 'Beginner', subtitle: 'Less than 6 months' },
  { value: 'intermediate', title: 'Intermediate', subtitle: '6 months – 2 years' },
  { value: 'advanced', title: 'Advanced', subtitle: '2+ years' },
]

export const WORKOUT_TYPES = ['Strength', 'Cardio', 'Running', 'Walking', 'Cycling', 'Yoga', 'HIIT', 'Functional', 'Sports', 'Swimming'] as const

export const TIMES: Option<PreferredTime>[] = [
  { value: 'morning', title: 'Morning', subtitle: '5 – 11 am', icon: 'sunny' },
  { value: 'afternoon', title: 'Afternoon', subtitle: '11 am – 5 pm', icon: 'partly-sunny' },
  { value: 'evening', title: 'Evening', subtitle: '5 – 9 pm', icon: 'cloudy-night' },
  { value: 'night', title: 'Late night', subtitle: 'After 9 pm', icon: 'moon' },
]

export const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const // index = rest_days value

export const STEP_GOALS = [5000, 7500, 10000, 12500, 15000] as const
