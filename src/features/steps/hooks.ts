import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '@/features/auth/AuthProvider'
import { localDate } from '@/lib/dates'
import { createSyncToken, getStepLog, saveManualSteps } from './api'

export function useTodaySteps() {
  const { user } = useAuth()
  return useQuery({ queryKey: ['steps', user?.id, localDate()], queryFn: () => getStepLog(user!.id, localDate()), enabled: !!user })
}

export function useSaveSteps() {
  const { user } = useAuth()
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (steps: number) => saveManualSteps(user!.id, localDate(), steps),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['steps'] })
      qc.invalidateQueries({ queryKey: ['leaderboard'] })
    },
  })
}

export const useCreateSyncToken = () => useMutation({ mutationFn: createSyncToken })
