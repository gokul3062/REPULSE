import { supabase } from '@/lib/supabase'
import type { NewSquad, Squad, SquadMember } from './types'

// RLS guarantees we only ever see squads we belong to.
export async function listMySquads(): Promise<Squad[]> {
  const { data, error } = await supabase.from('squads').select('*').is('archived_at', null).order('created_at', { ascending: true })
  if (error) throw error
  return data as Squad[]
}

export async function getSquad(id: string): Promise<Squad> {
  const { data, error } = await supabase.from('squads').select('*').eq('id', id).single()
  if (error) throw error
  return data as Squad
}

export async function listMembers(squadId: string): Promise<SquadMember[]> {
  const { data, error } = await supabase
    .from('squad_members')
    .select('user_id, role, joined_at, profiles!squad_members_user_id_fkey(display_name, avatar_url)')
    .eq('squad_id', squadId)
    .order('joined_at', { ascending: true })
  if (error) throw error
  return (data as any[]).map((row) => ({
    user_id: row.user_id,
    role: row.role,
    joined_at: row.joined_at,
    display_name: row.profiles?.display_name ?? 'Member',
    avatar_url: row.profiles?.avatar_url ?? null,
  }))
}

export async function createSquad(userId: string, input: NewSquad): Promise<Squad> {
  const { data, error } = await supabase
    .from('squads')
    .insert({
      name: input.name.trim(),
      description: input.description?.trim() || null,
      created_by: userId,
      max_members: input.maxMembers,
      weekly_workout_target: input.weeklyWorkoutTarget,
      weekly_step_target: input.weeklyStepTarget,
      timezone: input.timezone,
      rules: input.rules?.trim() || null,
    })
    .select()
    .single()
  if (error) throw error
  return data as Squad
}

export async function removeMember(squadId: string, userId: string) {
  const { error } = await supabase.from('squad_members').delete().eq('squad_id', squadId).eq('user_id', userId)
  if (error) throw error
}

export async function getSquadStreak(squadId: string): Promise<number> {
  const { data, error } = await supabase.rpc('squad_streak', { p_squad: squadId })
  if (error) throw error
  return (data as number) ?? 0
}
