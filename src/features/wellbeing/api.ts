import { supabase } from '@/lib/supabase'
import type { BlockedPerson, BlockKind, PauseReason, PrivacySettings, SquadSafety, Wellbeing } from './types'

async function call<T>(fn: string, args?: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.rpc(fn, args)
  if (error) throw error
  return data as T
}

export const getWellbeing = () => call<Wellbeing>('my_wellbeing')

/** Starts a break today (or changes the current one). days: 1–30, or null for open-ended. */
export const startBreak = (input: { days: number | null; reason: PauseReason; note?: string }) =>
  call<Wellbeing>('start_break', { p_days: input.days, p_reason: input.reason, p_note: input.note?.trim() || null })

export const endBreak = () => call<Wellbeing>('end_break')

export async function setHideRank(userId: string, hide: boolean) {
  const { error } = await supabase.from('profiles').update({ hide_rank: hide }).eq('id', userId)
  if (error) throw error
}

export async function setPrivacy(userId: string, privacy: PrivacySettings) {
  const { error } = await supabase.from('profiles').update({ privacy }).eq('id', userId)
  if (error) throw error
}

export const listBlocks = () => call<BlockedPerson[]>('my_blocks')
export const setBlock = (userId: string, kind: BlockKind) => call<void>('set_block', { p_user: userId, p_kind: kind })
export const removeBlock = (userId: string) => call<void>('remove_block', { p_user: userId })

export async function getSquadSafety(squadId: string): Promise<SquadSafety> {
  const { data, error } = await supabase.from('squads').select('kind_mode, no_body_photos').eq('id', squadId).single()
  if (error) throw error
  return { kind_mode: !!data.kind_mode, no_body_photos: !!data.no_body_photos }
}

/** Squad admins only (RLS). Throws when nothing was updated, so a non-admin gets a clear error. */
export async function updateSquadSafety(squadId: string, patch: Partial<SquadSafety>) {
  const { data, error } = await supabase.from('squads').update(patch).eq('id', squadId).select('id')
  if (error) throw error
  if (!data?.length) throw new Error('Only squad admins can change this')
}
