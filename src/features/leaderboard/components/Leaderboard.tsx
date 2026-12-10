import { useMemo, useState } from 'react'
import { View } from 'react-native'
import Animated, { FadeInDown, LinearTransition } from 'react-native-reanimated'
import { Lottie } from '@/components/motion/Lottie'
import { Avatar, Card, EmptyState, Segmented, Spinner, Text } from '@/components/ui'
import { colors, radius, space } from '@/theme'
import { useLeaderboard } from '../hooks'
import type { LeaderboardRow, Metric, Period } from '../types'

const value = (r: LeaderboardRow, m: Metric) => (m === 'steps' ? r.total_steps : r.workouts)
const unit = (m: Metric) => (m === 'steps' ? 'steps' : 'workout days')

/** Steps and workouts are ranked separately – never blended into one misleading score. */
export function Leaderboard({ squadId }: { squadId: string }) {
  const [period, setPeriod] = useState<Period>('week')
  const [metric, setMetric] = useState<Metric>('steps')
  const { data, isLoading } = useLeaderboard(squadId, period)
  const ranked = useMemo(() => [...(data ?? [])].sort((a, b) => value(b, metric) - value(a, metric)), [data, metric])
  const podium = ranked.slice(0, 3)

  return (
    <View style={{ gap: space(3) }}>
      <Segmented value={metric} onChange={setMetric} options={[{ value: 'steps', label: 'Steps' }, { value: 'workouts', label: 'Workouts' }]} />
      <Segmented value={period} onChange={setPeriod} options={[{ value: 'today', label: 'Today' }, { value: 'week', label: 'Week' }, { value: 'month', label: 'Month' }]} />
      {isLoading && <Spinner />}
      {!isLoading && ranked.length === 0 && <EmptyState title="Nothing to rank yet" />}

      {podium.length > 0 && (
        <Animated.View entering={FadeInDown.duration(350)} style={{ flexDirection: 'row', alignItems: 'flex-end', gap: space(2), paddingTop: space(2) }}>
          {[podium[1], podium[0], podium[2]].map((r, idx) => {
            if (!r) return <View key={idx} style={{ flex: 1 }} />
            const place = idx === 1 ? 1 : idx === 0 ? 2 : 3
            return (
              <View key={r.user_id} style={{ flex: 1, alignItems: 'center', gap: space(1.5) }}>
                {place === 1 && <Lottie name="trophy" size={56} loop={false} style={{ marginBottom: -space(2) }} />}
                <Avatar name={r.display_name} url={r.avatar_url} size={place === 1 ? 60 : 48} />
                <Text variant="caption" numberOfLines={1}>{r.display_name}</Text>
                <View style={{ width: '100%', height: place === 1 ? 92 : place === 2 ? 70 : 56, borderTopLeftRadius: radius.md, borderTopRightRadius: radius.md, backgroundColor: place === 1 ? colors.accent : colors.surface2, alignItems: 'center', justifyContent: 'center' }}>
                  <Text variant="number" tone={place === 1 ? 'onAccent' : 'default'}>{place}</Text>
                  <Text variant="captionStrong" tone={place === 1 ? 'onAccent' : 'muted'}>{value(r, metric).toLocaleString()}</Text>
                </View>
              </View>
            )
          })}
        </Animated.View>
      )}

      {ranked.length > 3 && (
        <Card style={{ padding: 0 }}>
          {ranked.slice(3).map((r, i) => (
            <Animated.View key={r.user_id} layout={LinearTransition} style={{ flexDirection: 'row', alignItems: 'center', gap: space(3), padding: space(3), borderTopWidth: i ? 1 : 0, borderColor: colors.border }}>
              <Text variant="bodyStrong" tone="muted" style={{ width: 22, textAlign: 'center' }}>{i + 4}</Text>
              <Avatar name={r.display_name} url={r.avatar_url} size={36} />
              <Text style={{ flex: 1 }}>{r.display_name}</Text>
              <Text variant="bodyStrong">{value(r, metric).toLocaleString()} <Text variant="caption" tone="muted">{unit(metric)}</Text></Text>
            </Animated.View>
          ))}
        </Card>
      )}
    </View>
  )
}
