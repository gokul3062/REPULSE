import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '@/features/auth/AuthProvider'
import {
  createMeasurementCategory,
  deleteBodyMetric,
  deleteMeasurement,
  deleteMeasurementCategory,
  getE1rmTrend,
  getGoalWeight,
  getPersonalRecords,
  getStreakStats,
  listBodyMetrics,
  listMeasurementCategories,
  listMeasurements,
  listMyActivity,
  listSteps,
  saveBodyMetric,
  saveMeasurement,
  setGoalWeight,
} from './api'
import type { BodyMetricInput } from './types'

export const progressKeys = {
  all: ['progress'] as const,
  activity: (uid?: string) => ['progress', 'activity', uid] as const,
  streak: (uid?: string) => ['progress', 'streak', uid] as const,
  records: (uid?: string) => ['progress', 'records', uid] as const,
  trend: (uid?: string, exerciseId?: string) => ['progress', 'trend', uid, exerciseId] as const,
  body: (uid?: string) => ['progress', 'body', uid] as const,
  goal: (uid?: string) => ['progress', 'goal', uid] as const,
  categories: (uid?: string) => ['progress', 'categories', uid] as const,
  measurements: (uid?: string) => ['progress', 'measurements', uid] as const,
  steps: (uid?: string, from?: string) => ['progress', 'steps', uid, from] as const,
}

export function useMyActivity() {
  const { user } = useAuth()
  return useQuery({ queryKey: progressKeys.activity(user?.id), queryFn: () => listMyActivity(user!.id), enabled: !!user })
}

export function useStreakStats() {
  const { user } = useAuth()
  return useQuery({ queryKey: progressKeys.streak(user?.id), queryFn: () => getStreakStats(user!.id), enabled: !!user })
}

/** Records for me, or for a squadmate when `userId` is given (the RPC returns nothing for non-squadmates). */
export function usePersonalRecords(userId?: string) {
  const { user } = useAuth()
  const uid = userId ?? user?.id
  return useQuery({ queryKey: progressKeys.records(uid), queryFn: () => getPersonalRecords(uid!), enabled: !!uid })
}

export function useE1rmTrend(userId: string | undefined, exerciseId: string | undefined) {
  return useQuery({ queryKey: progressKeys.trend(userId, exerciseId), queryFn: () => getE1rmTrend(userId!, exerciseId!), enabled: !!userId && !!exerciseId })
}

export function useBodyMetrics() {
  const { user } = useAuth()
  return useQuery({ queryKey: progressKeys.body(user?.id), queryFn: () => listBodyMetrics(user!.id), enabled: !!user })
}

function useInvalidateBody() {
  const { user } = useAuth()
  const qc = useQueryClient()
  return () => {
    qc.invalidateQueries({ queryKey: progressKeys.body(user?.id) })
    qc.invalidateQueries({ queryKey: ['profile', user?.id] }) // the trigger updated profiles.weight_kg
  }
}

export function useSaveBodyMetric() {
  const { user } = useAuth()
  const invalidate = useInvalidateBody()
  return useMutation({ mutationFn: (input: BodyMetricInput) => saveBodyMetric(user!.id, input), onSuccess: invalidate })
}

export function useDeleteBodyMetric() {
  const invalidate = useInvalidateBody()
  return useMutation({ mutationFn: deleteBodyMetric, onSuccess: invalidate })
}

export function useGoalWeight() {
  const { user } = useAuth()
  return useQuery({ queryKey: progressKeys.goal(user?.id), queryFn: () => getGoalWeight(user!.id), enabled: !!user })
}

export function useSetGoalWeight() {
  const { user } = useAuth()
  const qc = useQueryClient()
  return useMutation({ mutationFn: (kg: number | null) => setGoalWeight(user!.id, kg), onSuccess: () => qc.invalidateQueries({ queryKey: progressKeys.goal(user?.id) }) })
}

export function useMeasurementCategories() {
  const { user } = useAuth()
  return useQuery({ queryKey: progressKeys.categories(user?.id), queryFn: () => listMeasurementCategories(user!.id), enabled: !!user })
}

export function useMeasurements() {
  const { user } = useAuth()
  return useQuery({ queryKey: progressKeys.measurements(user?.id), queryFn: () => listMeasurements(user!.id), enabled: !!user })
}

function useInvalidateMeasurements() {
  const { user } = useAuth()
  const qc = useQueryClient()
  return () => {
    qc.invalidateQueries({ queryKey: progressKeys.categories(user?.id) })
    qc.invalidateQueries({ queryKey: progressKeys.measurements(user?.id) })
  }
}

export function useCreateMeasurementCategory() {
  const { user } = useAuth()
  const invalidate = useInvalidateMeasurements()
  return useMutation({ mutationFn: ({ name, unit }: { name: string; unit: string }) => createMeasurementCategory(user!.id, name, unit), onSuccess: invalidate })
}

export function useDeleteMeasurementCategory() {
  const invalidate = useInvalidateMeasurements()
  return useMutation({ mutationFn: deleteMeasurementCategory, onSuccess: invalidate })
}

export function useSaveMeasurement() {
  const { user } = useAuth()
  const invalidate = useInvalidateMeasurements()
  return useMutation({ mutationFn: (input: { category_id: string; measured_on: string; value: number }) => saveMeasurement(user!.id, input), onSuccess: invalidate })
}

export function useDeleteMeasurement() {
  const invalidate = useInvalidateMeasurements()
  return useMutation({ mutationFn: deleteMeasurement, onSuccess: invalidate })
}

export function useStepHistory(from: string, to: string) {
  const { user } = useAuth()
  return useQuery({ queryKey: progressKeys.steps(user?.id, from), queryFn: () => listSteps(user!.id, from, to), enabled: !!user })
}
