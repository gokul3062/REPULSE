/** Registers public/sw.js so the web app is installable and can receive Web Push. */
export function registerServiceWorker() {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return
  if (process.env.NODE_ENV !== 'production') return // avoid stale caches while developing
  navigator.serviceWorker.register('/sw.js').catch(() => {})
}
