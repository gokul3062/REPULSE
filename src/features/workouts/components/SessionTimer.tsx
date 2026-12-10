import { Text } from '@/components/ui'
import { useNow } from '@/lib/useNow'
import { formatDuration } from '../calories'

/** Live elapsed time since `startedAt` (frozen at `endedAt` once finished). */
export function useElapsedSeconds(startedAt: string, endedAt?: string | null) {
  const now = useNow()
  const end = endedAt ? new Date(endedAt).getTime() : now
  return Math.max(0, Math.floor((end - new Date(startedAt).getTime()) / 1000))
}

export function SessionTimer({ startedAt, endedAt, size = 'display' }: { startedAt: string; endedAt?: string | null; size?: 'display' | 'title' }) {
  const seconds = useElapsedSeconds(startedAt, endedAt)
  return <Text variant={size} style={{ fontVariant: ['tabular-nums'] }}>{formatDuration(seconds)}</Text>
}
