import { useEffect } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '@/features/auth/AuthProvider'
import { supabase } from '@/lib/supabase'
import { weekRange } from '@/lib/dates'
import { createCheckin, createCustomExercise, deleteWorkout, getStreak, getWeekSummary, hasCheckedInToday, listExercises, listFeed, logWorkout } from './api'
import type { Exercise, NewCheckin } from './types'

export const workoutKeys = {
  feed: ['feed'] as const,
  streak: (userId?: string) => ['streak', userId] as const,
  today: (userId?: string) => ['checked-in-today', userId] as const,
}

export function useFeed() {
  const qc = useQueryClient()
  useEffect(() => {
    // Live updates whenever someone in my squads posts.
    const channel = supabase
      .channel('feed')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'workout_checkins' }, () => qc.invalidateQueries({ queryKey: workoutKeys.feed }))
      .subscribe()
    return () => {
      supabase.removeChannel(channel)
    }
  }, [qc])
  return useQuery({ queryKey: workoutKeys.feed, queryFn: () => listFeed() })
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
    for (const key of [workoutKeys.feed, ['streak'], ['checked-in-today'], ['week'], ['squads'], ['leaderboard']]) qc.invalidateQueries({ queryKey: key })
  }
}

export function useLogWorkout() {
  const { user } = useAuth()
  const invalidate = useInvalidateWorkoutData()
  return useMutation({ mutationFn: (input: Parameters<typeof logWorkout>[1]) => logWorkout(user!.id, input), onSuccess: invalidate })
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
      qc.invalidateQueries({ queryKey: ['week'] })
    },
  })
}
