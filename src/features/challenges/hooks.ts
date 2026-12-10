import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '@/features/auth/AuthProvider'
import { engagementKeys } from '@/features/engagement/hooks'
import { createSquadChallenge, deleteSquadChallenge, getComebackStatus, getMonthlyChallenges, getSquadChallenge, getSquadChallenges } from './api'
import type { NewSquadChallenge } from './types'

/**
 * Keys sit under ['engagement', …] so the engagement layer's sync (any successful mutation, live squad feed updates)
 * refreshes challenge progress too.
 */
export const challengeKeys = {
  monthly: (u?: string) => [...engagementKeys.all, 'challenges', 'monthly', u] as const,
  comeback: (u?: string) => [...engagementKeys.all, 'challenges', 'comeback', u] as const,
  squadList: (s?: string) => [...engagementKeys.squad, 'challenges', 'list', s] as const,
  board: (id?: string) => [...engagementKeys.squad, 'challenges', 'board', id] as const,
}

export function useMonthlyChallenges() {
  const { user } = useAuth()
  return useQuery({ queryKey: challengeKeys.monthly(user?.id), queryFn: getMonthlyChallenges, enabled: !!user, staleTime: 60_000 })
}

export function useComebackStatus() {
  const { user } = useAuth()
  return useQuery({ queryKey: challengeKeys.comeback(user?.id), queryFn: getComebackStatus, enabled: !!user, staleTime: 5 * 60_000 })
}

export function useSquadChallenges(squadId?: string) {
  return useQuery({ queryKey: challengeKeys.squadList(squadId), queryFn: () => getSquadChallenges(squadId!), enabled: !!squadId, staleTime: 60_000 })
}

export function useSquadChallenge(id?: string) {
  return useQuery({ queryKey: challengeKeys.board(id), queryFn: () => getSquadChallenge(id!), enabled: !!id, staleTime: 30_000 })
}

export function useCreateSquadChallenge() {
  const { user } = useAuth()
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (input: NewSquadChallenge) => createSquadChallenge(input, user!.id),
    onSuccess: (_id, v) => qc.invalidateQueries({ queryKey: challengeKeys.squadList(v.squadId) }),
  })
}

export function useDeleteSquadChallenge(squadId?: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: deleteSquadChallenge,
    onSuccess: () => qc.invalidateQueries({ queryKey: challengeKeys.squadList(squadId) }),
  })
}
