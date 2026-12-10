import { useReducer } from 'react'
import type { ActivityLevel, ExperienceLevel, PreferredTime, Profile, Units } from '@/features/profile/types'

export interface OnboardingDraft {
  displayName: string
  username: string
  goal: string | null
  activityLevel: ActivityLevel | null
  experienceLevel: ExperienceLevel | null
  workouts: string[]
  daysPerWeek: number
  preferredTime: PreferredTime | null
  restDays: number[]
  units: Units
  height: string // in the chosen unit system (cm or inches)
  weight: string // kg or lb
  dateOfBirth: string // YYYY-MM-DD, optional
  dailyStepGoal: number
  shareHealth: boolean
  phone: string
  timezone: string
}

type Action = { type: 'set'; patch: Partial<OnboardingDraft> } | { type: 'toggle'; key: 'workouts' | 'restDays'; value: string | number }

function reducer(state: OnboardingDraft, action: Action): OnboardingDraft {
  if (action.type === 'set') return { ...state, ...action.patch }
  const list = state[action.key] as (string | number)[]
  const next = list.includes(action.value) ? list.filter((v) => v !== action.value) : [...list, action.value]
  return { ...state, [action.key]: next }
}

export function useOnboardingDraft(initial: Partial<OnboardingDraft>) {
  const [draft, dispatch] = useReducer(reducer, {
    displayName: '',
    username: '',
    goal: null,
    activityLevel: null,
    experienceLevel: null,
    workouts: [],
    daysPerWeek: 4,
    preferredTime: null,
    restDays: [6],
    units: 'metric',
    height: '',
    weight: '',
    dateOfBirth: '',
    dailyStepGoal: 10000,
    shareHealth: true,
    phone: '',
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone ?? 'Asia/Kolkata',
    ...initial,
  })
  return {
    draft,
    set: (patch: Partial<OnboardingDraft>) => dispatch({ type: 'set', patch }),
    toggle: (key: 'workouts' | 'restDays', value: string | number) => dispatch({ type: 'toggle', key, value }),
  }
}

export type DraftApi = ReturnType<typeof useOnboardingDraft>

/** Converts the draft into DB columns (always stored in metric). */
export function draftToProfile(d: OnboardingDraft) {
  const h = parseFloat(d.height)
  const w = parseFloat(d.weight)
  return {
    display_name: d.displayName.trim() || 'Member',
    // Skipped answers are stored as null (DB check constraints reject empty strings).
    username: d.username.trim().toLowerCase() || null,
    fitness_goal: d.goal || null,
    activity_level: d.activityLevel || null,
    experience_level: d.experienceLevel || null,
    preferred_workouts: d.workouts,
    workout_days_per_week: d.daysPerWeek,
    preferred_time: d.preferredTime || null,
    rest_days: d.restDays,
    units: d.units,
    height_cm: Number.isFinite(h) ? Math.round((d.units === 'metric' ? h : h * 2.54) * 10) / 10 : null,
    weight_kg: Number.isFinite(w) ? Math.round((d.units === 'metric' ? w : w * 0.453592) * 10) / 10 : null,
    date_of_birth: /^\d{4}-\d{2}-\d{2}$/.test(d.dateOfBirth) ? d.dateOfBirth : null,
    daily_step_goal: d.dailyStepGoal,
    share_health_with_squad: d.shareHealth,
    phone: d.phone.trim() || null,
    timezone: d.timezone,
    onboarded_at: new Date().toISOString(),
  }
}

/** Pre-fills the flow from a saved profile so members can revisit their answers later. */
export function profileToDraft(p: Profile): Partial<OnboardingDraft> {
  const imperial = p.units === 'imperial'
  const draft: Partial<OnboardingDraft> = {
    displayName: p.display_name,
    username: p.username ?? '',
    goal: p.fitness_goal,
    activityLevel: p.activity_level,
    experienceLevel: p.experience_level,
    workouts: p.preferred_workouts ?? [],
    daysPerWeek: p.workout_days_per_week,
    preferredTime: p.preferred_time,
    restDays: p.rest_days ?? [],
    units: p.units,
    height: p.height_cm != null ? String(imperial ? Math.round(p.height_cm / 2.54) : p.height_cm) : '',
    weight: p.weight_kg != null ? String(imperial ? Math.round(p.weight_kg / 0.453592) : p.weight_kg) : '',
    dateOfBirth: p.date_of_birth ?? '',
    dailyStepGoal: p.daily_step_goal,
    shareHealth: p.share_health_with_squad,
    phone: p.phone ?? '',
    timezone: p.timezone || undefined,
  }
  return Object.fromEntries(Object.entries(draft).filter(([, v]) => v !== undefined && v !== null))
}
