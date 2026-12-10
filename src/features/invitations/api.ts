import { supabase } from '@/lib/supabase'
import { webUrl } from '@/lib/webUrl'
import type { Invitation, InvitationCheck } from './types'

export const invitationLink = (token: string) => `${webUrl()}/join/${token}`

/** Accepts a full link or a bare token. */
export const tokenFromInput = (input: string) => input.trim().split('/').filter(Boolean).pop() ?? ''

export async function checkInvitation(token: string): Promise<InvitationCheck> {
  const { data, error } = await supabase.rpc('invitation_status', { p_token: token })
  if (error) throw error
  return (data as InvitationCheck[])[0]
}

export async function redeemInvitation(token: string): Promise<string> {
  const { data, error } = await supabase.rpc('redeem_invitation', { p_token: token })
  if (error) throw error
  return data as string
}

export async function listInvitations(squadId: string): Promise<Invitation[]> {
  const { data, error } = await supabase.from('squad_invitations').select('*').eq('squad_id', squadId).order('created_at', { ascending: false })
  if (error) throw error
  return data as Invitation[]
}

export async function createInvitation(squadId: string, expiresInDays: number | null, maxUses: number | null): Promise<Invitation> {
  const { data, error } = await supabase.rpc('create_invitation', { p_squad: squadId, p_expires_in_days: expiresInDays, p_max_uses: maxUses })
  if (error) throw error
  return data as Invitation
}

export async function revokeInvitation(invitationId: string) {
  const { error } = await supabase.rpc('revoke_invitation', { p_invitation: invitationId })
  if (error) throw error
}
