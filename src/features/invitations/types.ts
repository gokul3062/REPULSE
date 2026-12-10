export type InvitationStatus = 'valid' | 'invalid' | 'revoked' | 'expired' | 'used_up' | 'squad_inactive' | 'squad_full'

export interface InvitationCheck {
  status: InvitationStatus
  invitation_id: string | null
  squad_id: string | null
  squad_name: string | null
  inviter_name: string | null
}

export interface Invitation {
  id: string
  squad_id: string
  token: string
  created_by: string
  expires_at: string | null
  max_uses: number | null
  use_count: number
  revoked_at: string | null
  created_at: string
}

export const STATUS_COPY: Record<InvitationStatus, string> = {
  valid: 'Valid',
  invalid: 'This invitation link is not valid.',
  revoked: 'This invitation was revoked.',
  expired: 'This invitation has expired.',
  used_up: 'This invitation has been used the maximum number of times.',
  squad_inactive: 'This squad is no longer active.',
  squad_full: 'This squad is full.',
}

/** Display status for an admin's invitation list (computed client-side from the row). */
export function invitationState(i: Invitation): 'active' | 'revoked' | 'expired' | 'used up' {
  if (i.revoked_at) return 'revoked'
  if (i.expires_at && new Date(i.expires_at) < new Date()) return 'expired'
  if (i.max_uses !== null && i.use_count >= i.max_uses) return 'used up'
  return 'active'
}
