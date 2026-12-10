import { useSyncExternalStore } from 'react'
import { localDate } from '@/lib/dates'

/** Today's local date (YYYY-MM-DD). Re-renders only when the day changes, not every tick like useNow(). */
let today = localDate()
const subs = new Set<() => void>()
let timer: ReturnType<typeof setInterval> | null = null

function refresh() {
  const t = localDate()
  if (t !== today) {
    today = t
    subs.forEach((s) => s())
  }
}

function subscribe(cb: () => void) {
  subs.add(cb)
  refresh()
  timer ??= setInterval(refresh, 60_000)
  return () => {
    subs.delete(cb)
    if (!subs.size && timer) {
      clearInterval(timer)
      timer = null
    }
  }
}

export const useToday = () => useSyncExternalStore(subscribe, () => today, () => today)
