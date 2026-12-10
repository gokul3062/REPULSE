import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '@/features/auth/AuthProvider'
import {
  createSquad,
  getSquad,
  getSquadStreak,
  listMembers,
  listMySquads,
  removeMember,
} from './api'
import type { NewSquad } from './types'

export const squadKeys = {
  all: ['squads'] as const,
  one: (id: string) => ['squads', id] as const,
  members: (id: string) => ['squads', id, 'members'] as const,
  streak: (id: string) => ['squads', id, 'streak'] as const,
}

export const useMySquads = () => useQuery({ queryKey: squadKeys.all, queryFn: listMySquads })
export const useSquad = (id: string) => useQuery({ queryKey: squadKeys.one(id), queryFn: () => getSquad(id), enabled: !!id })
export const useSquadMembers = (id: string) => useQuery({ queryKey: squadKeys.members(id), queryFn: () => listMembers(id), enabled: !!id })
export const useSquadStreak = (id: string) => useQuery({ queryKey: squadKeys.streak(id), queryFn: () => getSquadStreak(id), enabled: !!id })

export function useCreateSquad() {
  const { user } = useAuth()
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (input: NewSquad) => createSquad(user!.id, input),
    onSuccess: () => qc.invalidateQueries({ queryKey: squadKeys.all }),
  })
}

export function useLeaveSquad(squadId: string) {
  const { user } = useAuth()
  const qc = useQueryClient()
  return useMutation({ mutationFn: () => removeMember(squadId, user!.id), onSuccess: () => qc.invalidateQueries({ queryKey: squadKeys.all }) })
}

export function useRemoveMember(squadId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (userId: string) => removeMember(squadId, userId),
    onSuccess: () => qc.invalidateQueries({ queryKey: squadKeys.members(squadId) }),
  })
}
