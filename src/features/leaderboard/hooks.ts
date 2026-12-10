import { useQuery } from '@tanstack/react-query'
import { getLeaderboard } from './api'
import type { Period } from './types'

export const useLeaderboard = (squadId: string, period: Period) =>
  useQuery({ queryKey: ['leaderboard', squadId, period], queryFn: () => getLeaderboard(squadId, period), enabled: !!squadId })
