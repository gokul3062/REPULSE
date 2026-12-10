import AsyncStorage from '@react-native-async-storage/async-storage'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useAuth } from '@/features/auth/AuthProvider'
import { engagementKeys } from '@/features/engagement/hooks'
import { celebrate } from '@/lib/celebrate'
import { getMemberAchievements, getMyAchievements } from './api'
import type { Achievement } from './types'

/**
 * Keys live under ['engagement', …] on purpose: the engagement layer already invalidates that prefix after every
 * successful mutation (workout logged or deleted, reaction, …), so badges refresh without extra wiring.
 */
export const achievementKeys = {
  mine: (u?: string) => [...engagementKeys.all, 'achievements', 'mine', u] as const,
  member: (u?: string) => [...engagementKeys.all, 'achievements', 'member', u] as const,
  seen: (u?: string) => ['achievements-seen', u] as const,
}

export function useMyAchievements() {
  const { user } = useAuth()
  return useQuery({ queryKey: achievementKeys.mine(user?.id), queryFn: getMyAchievements, enabled: !!user, staleTime: 60_000 })
}

/** Earned badges of any member I share a squad with (or me). */
export function useMemberAchievements(userId?: string) {
  return useQuery({ queryKey: achievementKeys.member(userId), queryFn: () => getMemberAchievements(userId!), enabled: !!userId, staleTime: 60_000 })
}

/** A badge earning is identified by key + earned_at, so a badge lost (workout deleted) and re-earned counts as new. */
export const seenToken = (a: Pick<Achievement, 'key' | 'earned_at'>) => `${a.key}@${a.earned_at}`
/** The toast only celebrates badges earned this recently; anything older is cabinet-only. */
const TOAST_WINDOW_MS = 24 * 60 * 60_000

/**
 * Which earned badges this device has already shown (AsyncStorage, shared through React Query so the toast and the
 * cabinet agree). The first time this device sees a member, every badge they already hold (including ones the
 * achievements migration backfilled) is silently marked seen, so only badges earned from then on are celebrated.
 * The key is versioned (v2) so devices that baselined under the older "last 24h" rule re-baseline once.
 */
export function useSeenAchievements(list: Achievement[] | undefined) {
  const { user } = useAuth()
  const qc = useQueryClient()
  const storageKey = user ? `repulse:achievements-seen:v2:${user.id}` : null
  const seen = useQuery({
    queryKey: achievementKeys.seen(user?.id),
    enabled: !!storageKey,
    staleTime: Infinity,
    queryFn: async (): Promise<string[] | null> => {
      try {
        const raw = await AsyncStorage.getItem(storageKey!)
        return raw ? (JSON.parse(raw) as string[]) : null
      } catch {
        return null
      }
    },
  })

  const markSeen = useCallback(
    (tokens: string[]) => {
      if (!storageKey || !tokens.length) return
      const key = achievementKeys.seen(user?.id)
      const next = Array.from(new Set([...(qc.getQueryData<string[] | null>(key) ?? []), ...tokens])).slice(-200)
      qc.setQueryData(key, next)
      AsyncStorage.setItem(storageKey, JSON.stringify(next)).catch(() => undefined)
    },
    [qc, storageKey, user?.id],
  )

  // First run on this device: everything already earned is backlog, mark it seen without celebrating.
  const firstRun = seen.isSuccess && seen.data === null && !!list
  useEffect(() => {
    if (!firstRun || !list) return
    markSeen(['__baseline', ...list.filter((a) => a.earned_at).map(seenToken)])
  }, [firstRun, list, markSeen])

  const fresh = useMemo(() => {
    if (!list || !seen.isSuccess || seen.data === null) return null
    const set = new Set(seen.data)
    return list.filter((a) => a.earned_at && !set.has(seenToken(a))).sort((a, b) => (a.earned_at! < b.earned_at! ? -1 : 1))
  }, [list, seen.isSuccess, seen.data])

  return { fresh, markSeen }
}

/**
 * New-badge toast state for an app-level overlay: the oldest unseen earned badge (one at a time), with celebrate()
 * (confetti on web, success haptic on native) fired once per badge. Call dismiss() when the toast closes.
 */
export function useNewAchievementToast() {
  const { data } = useMyAchievements()
  const { fresh, markSeen } = useSeenAchievements(data)
  // Fixed per mount (lazy initializer keeps render pure); the app root lives long, but a stale cutoff only lets a
  // badge that was already within the window through, which is harmless.
  const [mountedAt] = useState(() => Date.now())
  const recent = useMemo(() => fresh?.filter((a) => new Date(a.earned_at!).getTime() >= mountedAt - TOAST_WINDOW_MS) ?? null, [fresh, mountedAt])
  const achievement = recent?.[0] ?? null
  const token = achievement ? seenToken(achievement) : null

  useEffect(() => {
    if (token) celebrate()
  }, [token])

  const dismiss = useCallback(() => {
    if (token) markSeen([token])
  }, [markSeen, token])
  const dismissAll = useCallback(() => {
    if (recent?.length) markSeen(recent.map(seenToken))
  }, [recent, markSeen])

  return { achievement, remaining: recent?.length ?? 0, dismiss, dismissAll }
}
