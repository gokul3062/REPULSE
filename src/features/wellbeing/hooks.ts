import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query'
import { useAuth } from '@/features/auth/AuthProvider'
import { endBreak, getSquadSafety, getWellbeing, listBlocks, removeBlock, setBlock, setHideRank, setPrivacy, startBreak, updateSquadSafety } from './api'
import type { BlockKind, PauseReason, PrivacySettings, SquadSafety, Wellbeing } from './types'

export const wellbeingKeys = {
  all: ['wellbeing'] as const,
  me: (u?: string) => ['wellbeing', 'me', u] as const,
  blocks: (u?: string) => ['wellbeing', 'blocks', u] as const,
  squad: (s?: string) => ['wellbeing', 'squad', s] as const,
}

/** Breaks, rank hiding and privacy change what rankings, streaks, pulse and feeds show. */
function refreshEverywhere(qc: QueryClient) {
  for (const key of [wellbeingKeys.all, ['leaderboard'], ['engagement'], ['progress'], ['feed'], ['profile']]) qc.invalidateQueries({ queryKey: key })
}

export function useWellbeing() {
  const { user } = useAuth()
  return useQuery({ queryKey: wellbeingKeys.me(user?.id), queryFn: getWellbeing, enabled: !!user })
}

export function useStartBreak() {
  const { user } = useAuth()
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (input: { days: number | null; reason: PauseReason; note?: string }) => startBreak(input),
    onSuccess: (data) => {
      qc.setQueryData(wellbeingKeys.me(user?.id), data)
      refreshEverywhere(qc)
    },
  })
}

export function useEndBreak() {
  const { user } = useAuth()
  const qc = useQueryClient()
  return useMutation({
    mutationFn: endBreak,
    onSuccess: (data) => {
      qc.setQueryData(wellbeingKeys.me(user?.id), data)
      refreshEverywhere(qc)
    },
  })
}

/** Optimistic: the toggle flips straight away and rolls back on error. */
export function useSetHideRank() {
  const { user } = useAuth()
  const qc = useQueryClient()
  const key = wellbeingKeys.me(user?.id)
  return useMutation({
    mutationFn: (hide: boolean) => setHideRank(user!.id, hide),
    onMutate: async (hide) => {
      await qc.cancelQueries({ queryKey: key })
      const prev = qc.getQueryData<Wellbeing>(key)
      if (prev) qc.setQueryData<Wellbeing>(key, { ...prev, hide_rank: hide })
      return { prev }
    },
    onError: (_e, _v, ctx) => ctx?.prev && qc.setQueryData(key, ctx.prev),
    onSettled: () => refreshEverywhere(qc),
  })
}

export function useSetPrivacy() {
  const { user } = useAuth()
  const qc = useQueryClient()
  const key = wellbeingKeys.me(user?.id)
  return useMutation({
    mutationFn: (privacy: PrivacySettings) => setPrivacy(user!.id, privacy),
    onMutate: async (privacy) => {
      await qc.cancelQueries({ queryKey: key })
      const prev = qc.getQueryData<Wellbeing>(key)
      if (prev) qc.setQueryData<Wellbeing>(key, { ...prev, privacy })
      return { prev }
    },
    onError: (_e, _v, ctx) => ctx?.prev && qc.setQueryData(key, ctx.prev),
    onSettled: () => refreshEverywhere(qc),
  })
}

export function useBlocks() {
  const { user } = useAuth()
  return useQuery({ queryKey: wellbeingKeys.blocks(user?.id), queryFn: listBlocks, enabled: !!user })
}

export function useSetBlock() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ userId, kind }: { userId: string; kind: BlockKind | null }) => (kind ? setBlock(userId, kind) : removeBlock(userId)),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: wellbeingKeys.all })
      qc.invalidateQueries({ queryKey: ['feed'] })
      qc.invalidateQueries({ queryKey: ['comments'] })
      qc.invalidateQueries({ queryKey: ['reactions'] })
      qc.invalidateQueries({ queryKey: ['engagement', 'nudges'] })
    },
  })
}

export function useSquadSafety(squadId: string) {
  return useQuery({ queryKey: wellbeingKeys.squad(squadId), queryFn: () => getSquadSafety(squadId), enabled: !!squadId })
}

export function useUpdateSquadSafety(squadId: string) {
  const qc = useQueryClient()
  const key = wellbeingKeys.squad(squadId)
  return useMutation({
    mutationFn: (patch: Partial<SquadSafety>) => updateSquadSafety(squadId, patch),
    onMutate: async (patch) => {
      await qc.cancelQueries({ queryKey: key })
      const prev = qc.getQueryData<SquadSafety>(key)
      if (prev) qc.setQueryData<SquadSafety>(key, { ...prev, ...patch })
      return { prev }
    },
    onError: (_e, _v, ctx) => ctx?.prev && qc.setQueryData(key, ctx.prev),
    onSettled: () => {
      qc.invalidateQueries({ queryKey: key })
      qc.invalidateQueries({ queryKey: ['squads'] })
    },
  })
}
