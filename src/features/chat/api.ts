import { supabase } from '@/lib/supabase'
import type { Message } from './types'

export async function listMessages(squadId: string, limit = 100): Promise<Message[]> {
  const { data, error } = await supabase
    .from('messages')
    .select('id, squad_id, user_id, body, created_at, profiles(display_name)')
    .eq('squad_id', squadId)
    .order('created_at', { ascending: false })
    .limit(limit)
  if (error) throw error
  return (data as any[])
    .map((m) => ({ id: m.id, squad_id: m.squad_id, user_id: m.user_id, body: m.body, created_at: m.created_at, display_name: m.profiles?.display_name ?? 'Member' }))
    .reverse()
}

export async function sendMessage(squadId: string, userId: string, body: string) {
  const { error } = await supabase.from('messages').insert({ squad_id: squadId, user_id: userId, body })
  if (error) throw error
}
