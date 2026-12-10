import { useSyncExternalStore } from 'react'

/** Shared ticking clock (one interval for every timer on screen). Keeps render pure — no Date.now() in components. */
let now = Date.now()
const subs = new Set<() => void>()
let timer: ReturnType<typeof setInterval> | null = null

function tick() {
  now = Date.now()
  subs.forEach((s) => s())
}

function subscribe(cb: () => void) {
  subs.add(cb)
  if (!timer) {
    timer = setInterval(tick, 250)
    tick()
  }
  return () => {
    subs.delete(cb)
    if (!subs.size && timer) {
      clearInterval(timer)
      timer = null
    }
  }
}

export const useNow = () => useSyncExternalStore(subscribe, () => now, () => now)
