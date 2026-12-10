import { useEffect, useId } from 'react'
import { useInfiniteQuery, useMutation, useQueries, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '@/features/auth/AuthProvider'
import { supabase } from '@/lib/supabase'
import { weekRange } from '@/lib/dates'
import { createCheckin, createCustomExercise, deleteWorkout, getExerciseHistory, getStreak, getWeekSummary, getWorkout, hasCheckedInToday, listExercises, listFeed, logWorkout, setWorkoutFeel, updateWorkout } from './api'
import type { Exercise, ExerciseHistory, Feel, FeedCursor, NewCheckin, WorkoutEdit } from './types'

export const workoutKeys = {
  /** Prefix of every feed query (home feed and per-squad feeds). Invalidate this to refresh all feeds. */
  feed: ['feed'] as const,
  feedFor: (squadId?: string) => (squadId ? (['feed', 'squad', squadId] as const) : (['feed'] as const)),
  detail: (id: string) => ['workout', id] as const,
  streak: (userId?: string) => ['streak', userId] as const,
  today: (userId?: string) => ['checked-in-today', userId] as const,
  history: (exerciseId: string) => ['exercise-history', exerciseId] as const,
}

/**
 * Paginated feed (15 per page, newest first) with social counts. Home feed by default, or one squad's members.
 * `data` is the flattened list of loaded items, so callers can keep treating it as an array;
 * call `fetchNextPage()` while `hasNextPage` to load more.
 */
export function useFeed(squadId?: string) {
  const qc = useQueryClient()
  const channelId = useId()
  useEffect(() => {
    // Live updates whenever someone in my squads posts (RLS decides which inserts reach me).
    const channel = supabase
      .channel(`feed:${squadId ?? 'all'}:${channelId}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'workout_checkins' }, () => qc.invalidateQueries({ queryKey: workoutKeys.feedFor(squadId) }))
      .subscribe()
    return () => {
      supabase.removeChannel(channel)
    }
  }, [qc, squadId, channelId])
  return useInfiniteQuery({
    queryKey: workoutKeys.feedFor(squadId),
    queryFn: ({ pageParam }) => listFeed({ cursor: pageParam, squadId }),
    initialPageParam: null as FeedCursor | null,
    getNextPageParam: (last) => last.next,
    select: (data) => data.pages.flatMap((p) => p.items),
  })
}

export function useWorkout(id: string) {
  return useQuery({ queryKey: workoutKeys.detail(id), queryFn: () => getWorkout(id), enabled: !!id })
}

export function useMyStreak() {
  const { user } = useAuth()
  return useQuery({ queryKey: workoutKeys.streak(user?.id), queryFn: () => getStreak(user!.id), enabled: !!user })
}

export function useCheckedInToday() {
  const { user } = useAuth()
  return useQuery({ queryKey: workoutKeys.today(user?.id), queryFn: () => hasCheckedInToday(user!.id), enabled: !!user })
}

export function useMyWeek() {
  const { user } = useAuth()
  const { from, to } = weekRange()
  return useQuery({ queryKey: ['week', user?.id, from], queryFn: () => getWeekSummary(user!.id, from, to), enabled: !!user })
}

function useInvalidateWorkoutData() {
  const qc = useQueryClient()
  return () => {
    for (const key of [workoutKeys.feed, ['streak'], ['checked-in-today'], ['week'], ['squads'], ['leaderboard'], ['engagement'], ['progress'], ['muscle-stats'], ['muscle-exercises'], ['exercise-history'], ['workout']]) qc.invalidateQueries({ queryKey: key })
  }
}

export function useLogWorkout() {
  const { user } = useAuth()
  const invalidate = useInvalidateWorkoutData()
  return useMutation({ mutationFn: (input: Parameters<typeof logWorkout>[1]) => logWorkout(user!.id, input), onSuccess: invalidate })
}

/** Owner edit (duration, caption, category, rating, set weight/reps). */
export function useUpdateWorkout(id: string) {
  const invalidate = useInvalidateWorkoutData()
  return useMutation({ mutationFn: (edit: WorkoutEdit) => updateWorkout(id, edit), onSuccess: invalidate })
}

export function useSetWorkoutFeel(id: string) {
  const qc = useQueryClient()
  return useMutation({ mutationFn: (feel: Feel | null) => setWorkoutFeel(id, feel), onSuccess: () => qc.invalidateQueries({ queryKey: workoutKeys.detail(id) }) })
}

/** "Last time" + bests for every exercise in the live session, keyed by exercise id (fetched once per exercise). */
export function useExerciseHistories(exerciseIds: string[]): { data: Map<string, ExerciseHistory>; pending: Set<string> } {
  const ids = [...new Set(exerciseIds)]
  const results = useQueries({
    queries: ids.map((id) => ({ queryKey: workoutKeys.history(id), queryFn: () => getExerciseHistory(id), staleTime: 30 * 60_000 })),
  })
  const data = new Map<string, ExerciseHistory>()
  const pending = new Set<string>()
  results.forEach((r, i) => {
    if (r.data) data.set(ids[i], r.data)
    else if (r.isPending && !r.isError) pending.add(ids[i])
  })
  return { data, pending }
}

export function useDeleteWorkout() {
  const invalidate = useInvalidateWorkoutData()
  return useMutation({ mutationFn: deleteWorkout, onSuccess: invalidate })
}

export const useExercises = () => useQuery({ queryKey: ['exercises'], queryFn: listExercises, staleTime: 10 * 60_000 })

export function useCreateExercise() {
  const { user } = useAuth()
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ name, muscleGroup }: { name: string; muscleGroup: Exercise['muscle_group'] }) => createCustomExercise(user!.id, name, muscleGroup),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['exercises'] }),
  })
}

export function useCreateCheckin() {
  const { user } = useAuth()
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (input: NewCheckin) => createCheckin(user!.id, input),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: workoutKeys.feed })
      qc.invalidateQueries({ queryKey: ['streak'] })
      qc.invalidateQueries({ queryKey: ['checked-in-today'] })
      qc.invalidateQueries({ queryKey: ['squads'] })
      qc.invalidateQueries({ queryKey: ['leaderboard'] })
      for (const key of [['week'], ['engagement'], ['progress'], ['muscle-stats'], ['muscle-exercises']]) qc.invalidateQueries({ queryKey: key })
    },
  })
}
