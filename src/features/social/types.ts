/** Reactions offered in the picker. Tap on a post toggles the first one (🔥). */
export const REACTION_EMOJIS = ['🔥', '💪', '👏', '😤', '🏆'] as const
export const DEFAULT_REACTION = REACTION_EMOJIS[0]

export interface Reaction {
  emoji: string
  user_id: string
  display_name: string
  avatar_url: string | null
}

export interface Comment {
  id: string
  checkin_id: string
  user_id: string
  body: string
  created_at: string
  display_name: string
  avatar_url: string | null
  like_count: number
  liked_by_me: boolean
}

export const COMMENT_MAX = 500

export type ReportTarget = 'workout' | 'comment' | 'message' | 'user'

export const REPORT_REASONS = [
  { value: 'spam', label: 'Spam', hint: 'Ads, scams or repeated junk' },
  { value: 'inappropriate', label: 'Inappropriate', hint: 'Offensive, explicit or abusive content' },
  { value: 'fake_workout', label: 'Fake workout', hint: 'Old photo, not a real session, padded stats' },
  { value: 'other', label: 'Other', hint: 'Tell us what’s wrong' },
] as const

export type ReportReason = (typeof REPORT_REASONS)[number]['value']
