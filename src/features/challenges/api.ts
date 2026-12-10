import { supabase } from '@/lib/supabase'
import type { ComebackStatus, MonthlyChallenge, NewSquadChallenge, SquadChallengeBoard, SquadChallengeSummary } from './types'

async function call<T>(fn: string, args?: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.rpc(fn, args)
  if (error) throw error
  return data as T
}

export async function getMonthlyChallenges(): Promise<MonthlyChallenge[]> {
  const rows = await call<MonthlyChallenge[]>('monthly_challenges')
  return rows.map((r) => ({ ...r, progress: Number(r.progress), target: Number(r.target) }))
}

export async function getSquadChallenges(squadId: string): Promise<SquadChallengeSummary[]> {
  const rows = await call<SquadChallengeSummary[]>('squad_challenge_list', { p_squad: squadId })
  return rows.map((r) => ({ ...r, total: Number(r.total), goal: Number(r.goal), my_value: Number(r.my_value) }))
}

export async function getSquadChallenge(id: string): Promise<SquadChallengeBoard> {
  const b = await call<SquadChallengeBoard>('squad_challenge_progress', { p_challenge: id })
  return { ...b, total: Number(b.total), goal: Number(b.goal), board: b.board.map((r) => ({ ...r, value: Number(r.value) })) }
}

/** Squad admins only (enforced by RLS). */
export async function createSquadChallenge(input: NewSquadChallenge, userId: string): Promise<string> {
  const { data, error } = await supabase
    .from('squad_challenges')
    .insert({
      squad_id: input.squadId,
      created_by: userId,
      name: input.name.trim(),
      description: input.description?.trim() || null,
      metric: input.metric,
      scope: input.scope,
      target: input.target,
      starts_on: input.startsOn,
      ends_on: input.endsOn,
    })
    .select('id')
    .single()
  if (error) throw error
  return data.id as string
}

export async function deleteSquadChallenge(id: string) {
  const { data, error } = await supabase.from('squad_challenges').delete().eq('id', id).select('id')
  if (error) throw error
  if (!data?.length) throw new Error('Only squad admins can remove a challenge')
}

export const getComebackStatus = () => call<ComebackStatus>('comeback_status')
