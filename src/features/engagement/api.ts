import { weekRange } from '@/lib/dates'
import { supabase } from '@/lib/supabase'
import type { Mission, Nudge, PrimarySquad, Progression, PulseMember, RankGap, RecoveryInsight, SquadGoal, StreakStatus } from './types'

async function call<T>(fn: string, args?: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.rpc(fn, args)
  if (error) throw error
  return data as T
}

export const getProgression = () => call<Progression>('my_progression')
export const getDailyMissions = () => call<Mission[]>('daily_missions', {})
export const getStreakWithFreezes = (userId: string) => call<number>('current_streak_with_freezes', { p_user: userId })
export const getStreakStatus = () => call<StreakStatus>('streak_status')
export const spendStreakFreeze = () => call<number>('use_streak_freeze')
export const getSquadPulse = (squadId: string) => call<PulseMember[]>('squad_pulse', { p_squad: squadId })
export const getSquadGoal = async (squadId: string): Promise<SquadGoal> => {
  const g = await call<SquadGoal>('squad_week_goal', { p_squad: squadId })
  return { ...g, steps: Number(g.steps), step_target: Number(g.step_target) }
}
export const sendNudge = (toUser: string, squadId?: string) => call<string>('send_nudge', { p_to: toUser, p_squad: squadId ?? null })
export const getUnreadNudges = () => call<Nudge[]>('unread_nudges')
export const dismissNudges = (ids?: string[]) => call<number>('dismiss_nudges', { p_ids: ids ?? null })
export const getRecoveryInsight = () => call<RecoveryInsight | null>('recovery_insight')

/** My primary squad = the first one I joined (archived squads skipped). */
export async function getPrimarySquad(userId: string): Promise<PrimarySquad | null> {
  const { data, error } = await supabase
    .from('squad_members')
    .select('joined_at, squads(id, name, archived_at)')
    .eq('user_id', userId)
    .order('joined_at', { ascending: true })
    .limit(10)
  if (error) throw error
  const row = (data as any[]).find((r) => r.squads && !r.squads.archived_at)
  return row ? { id: row.squads.id, name: row.squads.name } : null
}

interface Row {
  user_id: string
  display_name: string
  total_steps: number
}

async function leaderboard(squadId: string, from: string, to: string): Promise<Row[]> {
  const rows = await call<any[]>('squad_leaderboard', { p_squad: squadId, p_from: from, p_to: to })
  return rows.map((r) => ({ user_id: r.user_id, display_name: r.display_name, total_steps: Number(r.total_steps) }))
}

/** This week's rank (same ordering as the Ranks screen), the step gap to the next person, and last week's rank. */
export async function getRankGap(squadId: string, userId: string): Promise<RankGap | null> {
  const now = new Date()
  const thisWeek = weekRange(now)
  const last = new Date(now)
  last.setDate(now.getDate() - 7)
  const lastWeek = weekRange(last)
  const [rows, prev] = await Promise.all([leaderboard(squadId, thisWeek.from, thisWeek.to), leaderboard(squadId, lastWeek.from, lastWeek.to)])
  const i = rows.findIndex((r) => r.user_id === userId)
  if (i < 0 || rows.length < 2) return null
  const me = rows[i]
  const j = prev.findIndex((r) => r.user_id === userId)
  const rival = i === 0 ? rows[1] : rows[i - 1]
  return {
    rank: i + 1,
    total: rows.length,
    lastRank: j < 0 ? null : j + 1,
    rival: { name: rival.display_name.split(' ')[0], steps: rival.total_steps },
    gapSteps: Math.abs(rival.total_steps - me.total_steps),
    leading: i === 0,
  }
}
