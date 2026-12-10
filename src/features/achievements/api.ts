import { supabase } from '@/lib/supabase'
import type { Achievement, EarnedAchievement } from './types'

async function call<T>(fn: string, args?: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.rpc(fn, args)
  if (error) throw error
  return data as T
}

/** The full catalogue with my progress (the server re-evaluates first). Hidden badges come back masked. */
export async function getMyAchievements(): Promise<Achievement[]> {
  const rows = await call<Achievement[]>('my_achievements')
  return rows.map((a) => ({ ...a, value: Number(a.value), target: Number(a.target), context: a.context ?? {} }))
}

/** Earned badges of a squadmate (or me), newest first. Empty for anyone outside my squads. */
export const getMemberAchievements = (userId: string) => call<EarnedAchievement[]>('member_achievements', { p_user: userId })
