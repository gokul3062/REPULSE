export type PauseReason = 'sick' | 'injury' | 'life' | 'travel'

export const PAUSE_REASONS: { value: PauseReason; label: string; emoji: string }[] = [
  { value: 'sick', label: 'Feeling sick', emoji: '🤒' },
  { value: 'injury', label: 'Injury', emoji: '🩹' },
  { value: 'life', label: 'Life stuff', emoji: '🌿' },
  { value: 'travel', label: 'Travelling', emoji: '✈️' },
]

/** Break lengths offered in the sheet. null = open-ended (end it whenever you’re ready). */
export const PAUSE_LENGTHS: { value: number | null; label: string }[] = [
  { value: 1, label: '1 day' },
  { value: 3, label: '3 days' },
  { value: 7, label: '1 week' },
  { value: 14, label: '2 weeks' },
  { value: null, label: 'Until I’m back' },
]

export interface Pause {
  id: string
  starts_on: string
  ends_on: string | null
  reason: PauseReason
  note: string | null
  /** Days left including today; null when open-ended. */
  days_left: number | null
}

export type PrivacyField = 'weight' | 'measurements' | 'photos' | 'prs'
export type PrivacyLevel = 'private' | 'squad'
export type PrivacySettings = Record<PrivacyField, PrivacyLevel>

export const PRIVACY_FIELDS: { field: PrivacyField; label: string; hint: string }[] = [
  { field: 'weight', label: 'Body weight', hint: 'Your weigh-ins and weight chart' },
  { field: 'measurements', label: 'Measurements', hint: 'Waist, arms and any custom measurements' },
  { field: 'photos', label: 'Workout photos', hint: 'Your posts stay in the feed; only the photo is hidden' },
  { field: 'prs', label: 'Personal records', hint: 'Heaviest lifts and estimated 1RM' },
]

/** my_wellbeing() */
export interface Wellbeing {
  today: string
  paused: boolean
  pause: Pause | null
  hide_rank: boolean
  privacy: PrivacySettings
}

export type BlockKind = 'mute' | 'block'

export interface BlockedPerson {
  user_id: string
  display_name: string
  avatar_url: string | null
  kind: BlockKind
  created_at: string
}

export interface SquadSafety {
  kind_mode: boolean
  no_body_photos: boolean
}

/** Positive reactions allowed in kind-only squads (mirrors kind_reactions() in the database). */
export const KIND_REACTIONS = ['🔥', '💪', '👏', '🏆', '❤️', '🙌', '🎉', '⭐', '💯', '👍'] as const
export const isKindReaction = (emoji: string) => (KIND_REACTIONS as readonly string[]).includes(emoji)
