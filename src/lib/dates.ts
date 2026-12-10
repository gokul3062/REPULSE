/** Calendar date (YYYY-MM-DD) in the device's local timezone. */
export function localDate(date = new Date()): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function weekRange(date = new Date()) {
  const day = (date.getDay() + 6) % 7 // Monday = 0
  const start = new Date(date)
  start.setDate(date.getDate() - day)
  const end = new Date(start)
  end.setDate(start.getDate() + 6)
  return { from: localDate(start), to: localDate(end) }
}

export function monthRange(date = new Date()) {
  return {
    from: localDate(new Date(date.getFullYear(), date.getMonth(), 1)),
    to: localDate(new Date(date.getFullYear(), date.getMonth() + 1, 0)),
  }
}

export function timeAgo(iso: string): string {
  const s = Math.max(1, Math.round((Date.now() - new Date(iso).getTime()) / 1000))
  if (s < 60) return 'just now'
  const m = Math.round(s / 60)
  if (m < 60) return `${m}m ago`
  const h = Math.round(m / 60)
  if (h < 24) return `${h}h ago`
  return `${Math.round(h / 24)}d ago`
}
