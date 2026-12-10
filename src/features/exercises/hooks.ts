import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '@/features/auth/AuthProvider'
import { createExercise, getExercise, listLibrary } from './api'
import type { ExerciseDetail, LibraryExercise, NewExercise } from './types'

export const exerciseKeys = {
  /** The whole library (shared by the grid, the session picker, info sheets and the template editor). */
  library: ['exercises'] as const,
  detail: (id: string) => ['exercise', id] as const,
}

/** ~900 rows, loaded once and filtered on the device. The library rarely changes, so keep it for hours. */
export function useExerciseLibrary() {
  return useQuery({ queryKey: exerciseKeys.library, queryFn: listLibrary, staleTime: 6 * 60 * 60_000, gcTime: 12 * 60 * 60_000 })
}

/** One exercise with steps. Shows the cached grid row instantly while the full row loads. */
export function useExerciseDetail(id: string | null | undefined) {
  const qc = useQueryClient()
  return useQuery({
    queryKey: exerciseKeys.detail(id ?? ''),
    queryFn: () => getExercise(id!),
    enabled: !!id,
    staleTime: 60 * 60_000,
    placeholderData: () => {
      const row = qc.getQueryData<LibraryExercise[]>(exerciseKeys.library)?.find((e) => e.id === id)
      return row ? ({ ...row, steps: [], instructions: null, force: null, mechanic: null, source: null } satisfies ExerciseDetail) : undefined
    },
  })
}

export function useCreateExercise() {
  const { user } = useAuth()
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (input: NewExercise) => createExercise(user!.id, input),
    onSuccess: (ex) => {
      // Show it immediately, then refetch in the background.
      qc.setQueryData<LibraryExercise[]>(exerciseKeys.library, (old) => (old ? [...old, ex].sort((a, b) => a.name.localeCompare(b.name)) : old))
      qc.invalidateQueries({ queryKey: exerciseKeys.library })
    },
  })
}
