import { useEffect, useId } from 'react'
import { useMutation, useQueries, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '@/features/auth/AuthProvider'
import { supabase } from '@/lib/supabase'
import {
  dismissNudges,
  getDailyMissions,
  getPrimarySquad,
  getProgression,
  getRankGap,
  getRecoveryInsight,
  getSquadGoal,
  getSquadPulse,
  getStreakStatus,
  getStreakWithFreezes,
  getUnreadNudges,
  sendNudge,
  spendStreakFreeze,
} from './api'

/** Everything lives under ['engagement'] so one invalidation refreshes the whole layer. */
export const engagementKeys = {
  all: ['engagement'] as const,
  progression: (u?: string) => ['engagement', 'progression', u] as const,
  missions: (u?: string) => ['engagement', 'missions', u] as const,
  streak: (u?: string) => ['engagement', 'streak', u] as const,
  streakStatus: (u?: string) => ['engagement', 'streak-status', u] as const,
  primarySquad: (u?: string) => ['engagement', 'primary-squad', u] as const,
  squad: ['engagement', 'squad'] as const,
  pulse: (s?: string) => ['engagement', 'squad', 'pulse', s] as const,
  goal: (s?: string) => ['engagement', 'squad', 'goal', s] as const,
  rank: (s?: string, u?: string) => ['engagement', 'squad', 'rank', s, u] as const,
  nudges: (u?: string) => ['engagement', 'nudges', u] as const,
  recovery: (u?: string) => ['engagement', 'recovery', u] as const,
}

const MIN = 60_000

export function useProgression() {
  const { user } = useAuth()
  return useQuery({ queryKey: engagementKeys.progression(user?.id), queryFn: getProgression, enabled: !!user, staleTime: MIN })
}

export function useDailyMissions() {
  const { user } = useAuth()
  return useQuery({ queryKey: engagementKeys.missions(user?.id), queryFn: getDailyMissions, enabled: !!user, staleTime: 30_000 })
}

/** Freeze- and rest-day-aware streak (current_streak_with_freezes). */
export function useStreakWithFreezes() {
  const { user } = useAuth()
  return useQuery({ queryKey: engagementKeys.streak(user?.id), queryFn: () => getStreakWithFreezes(user!.id), enabled: !!user, staleTime: MIN })
}

export function useStreakStatus() {
  const { user } = useAuth()
  return useQuery({ queryKey: engagementKeys.streakStatus(user?.id), queryFn: getStreakStatus, enabled: !!user, staleTime: MIN })
}

export function useSpendStreakFreeze() {
  const qc = useQueryClient()
  return useMutation({ mutationFn: spendStreakFreeze, onSuccess: () => qc.invalidateQueries({ queryKey: engagementKeys.all }) })
}

export function usePrimarySquad() {
  const { user } = useAuth()
  return useQuery({ queryKey: engagementKeys.primarySquad(user?.id), queryFn: () => getPrimarySquad(user!.id), enabled: !!user, staleTime: 5 * MIN })
}

export function useSquadPulse(squadId?: string) {
  return useQuery({ queryKey: engagementKeys.pulse(squadId), queryFn: () => getSquadPulse(squadId!), enabled: !!squadId, staleTime: 30_000 })
}

/** Pulse for several squads at once (same cache entries as useSquadPulse). */
export function useSquadPulses(squadIds: string[]) {
  return useQueries({
    queries: squadIds.map((id) => ({ queryKey: engagementKeys.pulse(id), queryFn: () => getSquadPulse(id), staleTime: 30_000 })),
  })
}

export function useSquadGoal(squadId?: string) {
  return useQuery({ queryKey: engagementKeys.goal(squadId), queryFn: () => getSquadGoal(squadId!), enabled: !!squadId, staleTime: MIN })
}

export function useRankGap(squadId?: string) {
  const { user } = useAuth()
  return useQuery({ queryKey: engagementKeys.rank(squadId, user?.id), queryFn: () => getRankGap(squadId!, user!.id), enabled: !!squadId && !!user, staleTime: MIN })
}

export function useRecoveryInsight() {
  const { user } = useAuth()
  return useQuery({ queryKey: engagementKeys.recovery(user?.id), queryFn: getRecoveryInsight, enabled: !!user, staleTime: 10 * MIN })
}

export function useSendNudge() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ toUser, squadId }: { toUser: string; squadId?: string }) => sendNudge(toUser, squadId),
    onSettled: (_d, _e, v) => qc.invalidateQueries({ queryKey: engagementKeys.pulse(v.squadId) }),
  })
}

/** Unread nudges for me, kept live with a Realtime subscription on my incoming nudges. */
export function useUnreadNudges() {
  const { user } = useAuth()
  const qc = useQueryClient()
  // Unique per mounted hook: supabase.channel() reuses an existing topic, and a remount/second caller would then
  // add listeners to an already-subscribed channel ("cannot add postgres_changes callbacks after subscribe()").
  const channelId = useId()
  useEffect(() => {
    if (!user) return
    const channel = supabase
      .channel(`nudges:${user.id}:${channelId}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'nudges', filter: `to_user=eq.${user.id}` }, () =>
        qc.invalidateQueries({ queryKey: engagementKeys.nudges(user.id) }),
      )
      .subscribe()
    return () => {
      supabase.removeChannel(channel)
    }
  }, [qc, user, channelId])
  return useQuery({ queryKey: engagementKeys.nudges(user?.id), queryFn: getUnreadNudges, enabled: !!user, staleTime: 30_000 })
}

export function useDismissNudges() {
  const { user } = useAuth()
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (ids?: string[]) => dismissNudges(ids),
    onMutate: (ids) => {
      // optimistic: hide immediately
      qc.setQueryData(engagementKeys.nudges(user?.id), (old: { id: string }[] | undefined) => (ids ? old?.filter((n) => !ids.includes(n.id)) : []))
    },
    onSettled: () => qc.invalidateQueries({ queryKey: engagementKeys.nudges(user?.id) }),
  })
}

/**
 * Keeps XP, missions and squad widgets fresh without extra sockets:
 * any successful mutation anywhere in the app (workout, steps, reaction, chat…) refreshes the engagement layer,
 * and a live feed update (someone in the squad posted) refreshes the squad widgets.
 */
export function useEngagementSync() {
  const qc = useQueryClient()
  useEffect(() => {
    const offMutations = qc.getMutationCache().subscribe((e) => {
      if (e.type === 'updated' && e.action.type === 'success') qc.invalidateQueries({ queryKey: engagementKeys.all })
    })
    const offQueries = qc.getQueryCache().subscribe((e) => {
      if (e.type === 'updated' && e.action.type === 'success' && e.query.queryKey[0] === 'feed' && e.query.state.dataUpdateCount > 1) {
        qc.invalidateQueries({ queryKey: engagementKeys.squad })
      }
    })
    return () => {
      offMutations()
      offQueries()
    }
  }, [qc])
}
