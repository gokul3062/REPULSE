import { useQuery } from '@tanstack/react-query'
import { useWellbeing } from '@/features/wellbeing/hooks'
import { getEffortBoard, getLeaderboard, getStandings, getWeeklyChampions } from './api'
import type { Period } from './types'

/** Every query lives under ['leaderboard'] (logging a workout invalidates that prefix). */
export const leaderboardKeys = {
  totals: (squadId: string, period: Period) => ['leaderboard', squadId, period] as const,
  effort: (squadId: string, period: Period) => ['leaderboard', 'effort', squadId, period] as const,
  standings: (ids: string[], hide: boolean) => ['leaderboard', 'standings', ids.join(','), hide] as const,
  champions: (squadId: string) => ['leaderboard', 'champions', squadId] as const,
}

export const useLeaderboard = (squadId: string, period: Period) =>
  useQuery({ queryKey: leaderboardKeys.totals(squadId, period), queryFn: () => getLeaderboard(squadId, period), enabled: !!squadId })

export const useEffortBoard = (squadId: string, period: Period) =>
  useQuery({ queryKey: leaderboardKeys.effort(squadId, period), queryFn: () => getEffortBoard(squadId, period), enabled: !!squadId })

export function useStandings(squads: { id: string; name: string }[] | undefined) {
  const { data: me } = useWellbeing()
  const list = squads ?? []
  const hide = me?.hide_rank ?? false
  return useQuery({
    queryKey: leaderboardKeys.standings(list.map((s) => s.id), hide),
    queryFn: () => getStandings(list, hide),
    enabled: list.length > 0,
  })
}

export const useWeeklyChampions = (squadId: string) =>
  useQuery({ queryKey: leaderboardKeys.champions(squadId), queryFn: () => getWeeklyChampions(squadId, 8), enabled: !!squadId, staleTime: 10 * 60_000 })
