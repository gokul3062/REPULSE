import AsyncStorage from '@react-native-async-storage/async-storage'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '@/features/auth/AuthProvider'
import { localDate } from '@/lib/dates'
import { getMuscleExercises, getMuscleStats } from './api'
import type { Muscle } from './types'

export const muscleKeys = {
  stats: (userId: string | undefined, days: number) => ['muscle-stats', userId, days] as const,
  exercises: (userId: string | undefined, muscle: Muscle | null, days: number) => ['muscle-exercises', userId, muscle, days] as const,
  insightDismissed: (userId: string | undefined, day: string) => ['recovery-insight-dismissed', userId, day] as const,
}

/**
 * Per-muscle stats (sets, volume, last trained, recovery) for the signed-in member. Stale after 30 s so a freshly
 * logged workout shows up the next time a screen mounts; invalidate ['muscle-stats'] to refresh immediately.
 */
export function useMuscleStats(days = 28) {
  const { user } = useAuth()
  return useQuery({
    queryKey: muscleKeys.stats(user?.id, days),
    queryFn: () => getMuscleStats(days),
    enabled: !!user,
    staleTime: 30_000,
  })
}

export function useMuscleExercises(muscle: Muscle | null, days = 28) {
  const { user } = useAuth()
  return useQuery({
    queryKey: muscleKeys.exercises(user?.id, muscle, days),
    queryFn: () => getMuscleExercises(muscle!, days),
    enabled: !!user && !!muscle,
    staleTime: 60_000,
  })
}

const dismissKey = (userId: string) => `repulse.recovery-insight.dismissed.${userId}`

/** Whether the recovery insight was dismissed today (stored per device in AsyncStorage) + a dismiss action. */
export function useInsightDismissal() {
  const { user } = useAuth()
  const qc = useQueryClient()
  const today = localDate()
  const key = muscleKeys.insightDismissed(user?.id, today)
  const query = useQuery({
    queryKey: key,
    queryFn: async () => (await AsyncStorage.getItem(dismissKey(user!.id))) === today,
    enabled: !!user,
    staleTime: Infinity,
  })
  const dismiss = useMutation({
    mutationFn: () => AsyncStorage.setItem(dismissKey(user!.id), today),
    onMutate: () => qc.setQueryData(key, true),
  })
  return { dismissed: query.data ?? true, ready: query.isSuccess, dismiss: () => dismiss.mutate() }
}
