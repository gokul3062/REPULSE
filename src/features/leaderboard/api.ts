import { localDate, monthRange, weekRange } from '@/lib/dates'
import { supabase } from '@/lib/supabase'
import type { LeaderboardRow, Period } from './types'

export function periodRange(period: Period) {
  if (period === 'today') return { from: localDate(), to: localDate() }
  return period === 'week' ? weekRange() : monthRange()
}

export async function getLeaderboard(squadId: string, period: Period): Promise<LeaderboardRow[]> {
  const { from, to } = periodRange(period)
  const { data, error } = await supabase.rpc('squad_leaderboard', { p_squad: squadId, p_from: from, p_to: to })
  if (error) throw error
  return (data as any[]).map((r) => ({ ...r, total_steps: Number(r.total_steps), workouts: Number(r.workouts) }))
}
