import { useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'
import { AppState } from 'react-native'
import { AUTO_STEPS_SUPPORTED, syncStepsNow } from './autoSteps'

/** When automatic steps are on: sync on mount and every time the app comes back to the foreground. */
export function useAutoStepSync() {
  const qc = useQueryClient()
  useEffect(() => {
    if (!AUTO_STEPS_SUPPORTED) return
    const run = () =>
      syncStepsNow()
        .then((n) => {
          if (n != null) qc.invalidateQueries({ queryKey: ['steps'] })
        })
        .catch(() => {})
    run()
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') run()
    })
    return () => sub.remove()
  }, [qc])
}
