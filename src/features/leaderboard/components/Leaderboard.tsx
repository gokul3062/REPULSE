import { Ionicons } from '@expo/vector-icons'
import { useState } from 'react'
import { View } from 'react-native'
import Animated, { FadeInDown, LinearTransition } from 'react-native-reanimated'
import { Lottie } from '@/components/motion/Lottie'
import { Avatar, Card, EmptyState, ErrorText, Segmented, Skeleton, Text } from '@/components/ui'
import { useWellbeing } from '@/features/wellbeing/hooks'
import { errorMessage } from '@/lib/errors'
import { colors, radius, space } from '@/theme'
import { useEffortBoard } from '../hooks'
import type { EffortRow, Metric, Mode, Period } from '../types'
import { boardOf, detailOf, order, rankOf, unitOf, valueOf, type Board } from './board'

function BoardSkeleton() {
  return (
    <View style={{ gap: space(3) }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: space(2) }}>
        {[70, 92, 56].map((h, i) => (
          <View key={i} style={{ flex: 1, alignItems: 'center', gap: space(2) }}>
            <Skeleton width={44} height={44} r={22} />
            <Skeleton height={h} r={radius.md} />
          </View>
        ))}
      </View>
      <Skeleton height={56} r={radius.lg} />
      <Skeleton height={56} r={radius.lg} />
    </View>
  )
}

function Podium({ rows, board }: { rows: EffortRow[]; board: Board }) {
  const slots = [rows[1], rows[0], rows[2]]
  return (
    <Animated.View entering={FadeInDown.duration(350)} style={{ flexDirection: 'row', alignItems: 'flex-end', gap: space(2), paddingTop: space(2) }}>
      {slots.map((r, idx) => {
        if (!r) return <View key={idx} style={{ flex: 1 }} />
        const place = rankOf(r, board) ?? idx + 1
        const top = idx === 1
        return (
          <View key={r.user_id ?? idx} style={{ flex: 1, minWidth: 0, alignItems: 'center', gap: space(1.5) }}>
            {top && <Lottie name="trophy" size={52} loop={false} style={{ marginBottom: -space(2) }} />}
            <Avatar name={r.display_name} url={r.avatar_url} size={top ? 56 : 44} />
            <Text variant="caption" numberOfLines={1} tone={r.is_me ? 'accent' : 'default'}>{r.is_me ? 'You' : r.display_name}</Text>
            <View style={{ width: '100%', height: top ? 92 : idx === 0 ? 70 : 56, borderTopLeftRadius: radius.md, borderTopRightRadius: radius.md, backgroundColor: top ? colors.accent : colors.surface2, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 2 }}>
              <Text variant="number" tone={top ? 'onAccent' : 'default'}>{place}</Text>
              <Text variant="captionStrong" tone={top ? 'onAccent' : 'muted'} numberOfLines={1} adjustsFontSizeToFit>{valueOf(r, board)}</Text>
            </View>
          </View>
        )
      })}
    </Animated.View>
  )
}

export function BoardRow({ r, board, first, compact }: { r: EffortRow; board: Board; first?: boolean; compact?: boolean }) {
  const place = rankOf(r, board)
  const detail = compact ? null : detailOf(r, board)
  return (
    <Animated.View
      layout={LinearTransition}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: space(3),
        paddingVertical: compact ? space(2.5) : space(3),
        paddingHorizontal: space(3),
        borderTopWidth: first ? 0 : 1,
        borderColor: colors.border,
        backgroundColor: r.is_me ? colors.accentDim : 'transparent',
      }}
    >
      <Text variant="bodyStrong" tone={r.is_me ? 'accent' : 'muted'} style={{ width: 24, textAlign: 'center' }}>{place ?? '–'}</Text>
      {r.hidden ? (
        <View style={{ width: compact ? 30 : 36, height: compact ? 30 : 36, borderRadius: 18, backgroundColor: colors.surface2, alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name="eye-off-outline" size={16} color={colors.faint} />
        </View>
      ) : (
        <Avatar name={r.display_name} url={r.avatar_url} size={compact ? 30 : 36} />
      )}
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text variant={r.is_me ? 'bodyStrong' : 'body'} tone={r.hidden ? 'faint' : 'default'} numberOfLines={1}>{r.is_me ? 'You' : r.display_name}</Text>
        {r.hidden ? <Text variant="caption" tone="faint" numberOfLines={1}>Prefers not to be ranked</Text> : detail ? <Text variant="caption" tone="muted" numberOfLines={1}>{detail}</Text> : null}
      </View>
      {!r.hidden && (
        <View style={{ alignItems: 'flex-end' }}>
          <Text variant="bodyStrong">{valueOf(r, board)}</Text>
          {!compact && <Text variant="caption" tone="muted">{unitOf(board)}</Text>}
        </View>
      )}
    </Animated.View>
  )
}

/**
 * Full squad leaderboard. Effort (default) scores everyone against their own weekly goal; Totals ranks raw steps or
 * workout days. Members on a break are left out; members who hide their rank show as "Hidden" without a place.
 */
export function Leaderboard({ squadId }: { squadId: string }) {
  const [mode, setMode] = useState<Mode>('effort')
  const [metric, setMetric] = useState<Metric>('steps')
  const [period, setPeriod] = useState<Period>('week')
  const { data, isLoading, error } = useEffortBoard(squadId, period)
  const { data: me } = useWellbeing()
  const board = boardOf(mode, metric)
  const { ranked, hidden } = order(data ?? [], board)
  const podium = ranked.slice(0, 3)
  const rest = ranked.slice(3)
  const mine = ranked.find((r) => r.is_me)

  return (
    <View style={{ gap: space(3) }}>
      <Segmented value={mode} onChange={setMode} options={[{ value: 'effort', label: 'Effort' }, { value: 'totals', label: 'Totals' }]} />
      {mode === 'effort' ? (
        <Text variant="caption" tone="muted">Scored against each person’s own goal. Workouts and steps count half each, up to 150%.</Text>
      ) : (
        <Segmented value={metric} onChange={setMetric} options={[{ value: 'steps', label: 'Steps' }, { value: 'workouts', label: 'Workouts' }]} />
      )}
      <Segmented value={period} onChange={setPeriod} options={[{ value: 'today', label: 'Today' }, { value: 'week', label: 'Week' }, { value: 'month', label: 'Month' }]} />

      {me?.paused && (
        <Card style={{ flexDirection: 'row', gap: space(3), alignItems: 'center' }}>
          <Text style={{ fontSize: 22 }}>🌿</Text>
          <Text tone="muted" style={{ flex: 1 }}>You’re on a break, so you’re off the board. You’ll be back on it when you return.</Text>
        </Card>
      )}
      {mine && me?.hide_rank && (
        <Text variant="caption" tone="muted">Your rank is hidden. Only you can see your place.</Text>
      )}

      {isLoading && <BoardSkeleton />}
      <ErrorText error={error ? errorMessage(error) : null} />
      {!isLoading && !error && ranked.length === 0 && hidden.length === 0 && <EmptyState title="Nothing to rank yet" hint="Log a workout or some steps to get the board going." />}

      {podium.length > 0 && <Podium rows={podium} board={board} />}

      {(rest.length > 0 || hidden.length > 0) && (
        <Card style={{ padding: 0, overflow: 'hidden' }}>
          {rest.map((r, i) => (
            <BoardRow key={r.user_id ?? `r${i}`} r={r} board={board} first={i === 0} />
          ))}
          {hidden.map((r, i) => (
            <BoardRow key={`hidden-${i}`} r={r} board={board} first={rest.length === 0 && i === 0} />
          ))}
        </Card>
      )}
    </View>
  )
}
