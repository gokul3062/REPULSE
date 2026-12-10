import { localDate, monthRange, weekRange } from '@/lib/dates'
import { supabase } from '@/lib/supabase'
import type { EffortRow, LeaderboardRow, Period, Standing, WeeklyChampions } from './types'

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

const num = (v: unknown) => (v == null ? null : Number(v))

async function effortRange(squadId: string, from: string, to: string): Promise<EffortRow[]> {
  const { data, error } = await supabase.rpc('squad_leaderboard_effort', { p_squad: squadId, p_from: from, p_to: to })
  if (error) throw error
  return (data as any[]).map((r) => ({
    ...r,
    workout_target: num(r.workout_target),
    steps: num(r.steps),
    step_target: num(r.step_target),
  }))
}

export const getEffortBoard = (squadId: string, period: Period) => {
  const { from, to } = periodRange(period)
  return effortRange(squadId, from, to)
}

const firstName = (name: string) => name.split(' ')[0] || name

function standingFrom(squadId: string, squadName: string, rows: EffortRow[], last: EffortRow[], hideRank: boolean): Standing {
  const ranked = rows.filter((r) => r.steps_rank != null)
  const me = rows.find((r) => r.is_me)
  const base = { squadId, squadName, total: ranked.length, hiddenFromOthers: hideRank }
  if (!me || me.steps_rank == null || me.steps == null) return { ...base, away: true, rank: null, lastRank: null, rival: null }
  const prev = last.find((r) => r.is_me)?.steps_rank ?? null
  const others = ranked.filter((r) => !r.is_me && r.steps != null)
  const mySteps = me.steps
  const above = others.filter((r) => (r.steps as number) > mySteps).sort((a, b) => (a.steps as number) - (b.steps as number))[0]
  const below = others.filter((r) => (r.steps as number) <= mySteps).sort((a, b) => (b.steps as number) - (a.steps as number))[0]
  const rival = above
    ? { name: firstName(above.display_name), gap: (above.steps as number) - mySteps, ahead: false }
    : below
      ? { name: firstName(below.display_name), gap: mySteps - (below.steps as number), ahead: true }
      : null
  return { ...base, away: false, rank: me.steps_rank, lastRank: prev, rival }
}

/** My place (steps, this week) in each squad, with last week's place and the gap to the next person. */
export async function getStandings(squads: { id: string; name: string }[], hideRank: boolean): Promise<Standing[]> {
  const now = new Date()
  const thisWeek = weekRange(now)
  const lastDate = new Date(now)
  lastDate.setDate(now.getDate() - 7)
  const lastWeek = weekRange(lastDate)
  return Promise.all(
    squads.map(async (s) => {
      const [rows, last] = await Promise.all([effortRange(s.id, thisWeek.from, thisWeek.to), effortRange(s.id, lastWeek.from, lastWeek.to)])
      return standingFrom(s.id, s.name, rows, last, hideRank)
    }),
  )
}

export async function getWeeklyChampions(squadId: string, weeks = 8): Promise<WeeklyChampions[]> {
  const { data, error } = await supabase.rpc('squad_weekly_champions', { p_squad: squadId, p_weeks: weeks })
  if (error) throw error
  return (data as any[]).map((r) => ({ ...r, steps: num(r.steps) }))
}
