import AsyncStorage from '@react-native-async-storage/async-storage'
import { useCallback, useEffect, useRef, useState } from 'react'

/**
 * A boolean remembered per day on this device (e.g. "missions celebrated", "recovery tip dismissed").
 * Returns null while loading, then true/false.
 */
export function useDayFlag(name: string, day: string | undefined) {
  const storageKey = day ? `repulse:${name}:${day}` : null
  const [state, setState] = useState<{ key: string | null; value: boolean }>({ key: null, value: false })
  const writing = useRef<string | null>(null)

  useEffect(() => {
    if (!storageKey) return
    let alive = true
    AsyncStorage.getItem(storageKey)
      .then((v) => alive && setState({ key: storageKey, value: v === '1' }))
      .catch(() => alive && setState({ key: storageKey, value: false }))
    return () => {
      alive = false
    }
  }, [storageKey])

  const set = useCallback(() => {
    if (!storageKey || writing.current === storageKey) return
    writing.current = storageKey
    AsyncStorage.setItem(storageKey, '1')
      .catch(() => undefined)
      .then(() => setState({ key: storageKey, value: true }))
  }, [storageKey])

  return [state.key === storageKey && storageKey ? state.value : null, set] as const
}

/** 12_400 → "12.4k" (compact numbers for tight mobile tiles). */
export function compact(n: number) {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(n >= 10_000_000 ? 0 : 1).replace(/\.0$/, '')}M`
  if (n >= 1_000) return `${(n / 1_000).toFixed(n >= 10_000 ? 0 : 1).replace(/\.0$/, '')}k`
  return String(n)
}
