import { router } from 'expo-router'
import { useWindowDimensions, View } from 'react-native'
import { Lottie } from '@/components/motion/Lottie'
import { Button, Card, Text } from '@/components/ui'
import { colors, radius, space } from '@/theme'
import { useComebackStatus } from '../hooks'
import { TenMinuteButton } from './TenMinuteButton'

/**
 * Comeback mode: shown when the current streak is 0 but the member once had a 5+ day run. Supportive, never shaming:
 * it points at the best run, a small restart goal for this week and a "best 4 of the last 6 weeks" consistency score
 * (a single missed week can't sink it). Returns null when it doesn't apply.
 */
export function ComebackCard() {
  const { data } = useComebackStatus()
  const narrow = useWindowDimensions().width < 360
  if (!data?.applicable) return null

  const left = Math.max(0, data.restart_target - data.week_days)
  const restart =
    left === 0
      ? 'Rhythm restarted this week. Nice work.'
      : left === data.restart_target
        ? `${left} workout${left === 1 ? '' : 's'} this week restarts your rhythm.`
        : `${left} more this week restarts your rhythm.`
  const maxDays = Math.max(data.week_goal, ...data.weeks.map((w) => w.days), 1)

  return (
    <Card accent style={{ gap: space(3) }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(3) }}>
        {!narrow && <Lottie name="streak" size={56} />}
        <View style={{ flex: 1, minWidth: 0, gap: space(1) }}>
          <Text variant="label" tone="accent">Comeback mode</Text>
          <Text variant="heading">Fresh start.</Text>
          <Text variant="body" tone="muted">
            Your best was {data.longest} days. {restart}
          </Text>
        </View>
      </View>

      <View style={{ flexDirection: 'row', gap: space(1.5) }} accessibilityLabel={`${data.week_days} of ${data.restart_target} workouts this week`}>
        {Array.from({ length: data.restart_target }).map((_, i) => (
          <View key={i} style={{ flex: 1, height: 8, borderRadius: radius.pill, backgroundColor: i < data.week_days ? colors.accent : colors.surface3 }} />
        ))}
      </View>

      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: space(3), padding: space(3), borderRadius: radius.md, backgroundColor: colors.surface }}>
        <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
          <Text variant="number" style={{ fontSize: 30, lineHeight: 32 }}>{data.consistency_pct}%</Text>
          <Text variant="caption" tone="muted">Consistency · best 4 of your last 6 weeks</Text>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 4, height: 40 }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          {data.weeks.map((w) => (
            <View
              key={w.week_start}
              style={{
                width: 8,
                height: Math.max(4, (40 * Math.min(w.days, maxDays)) / maxDays),
                borderRadius: 3,
                backgroundColor: w.days >= data.week_goal ? colors.accent : w.days > 0 ? colors.accent2 : colors.surface3,
                opacity: w.days > 0 ? 1 : 0.8,
              }}
            />
          ))}
        </View>
      </View>

      <View style={{ flexDirection: narrow ? 'column' : 'row', gap: space(2) }}>
        <Button title="Start a workout" size="sm" onPress={() => router.navigate('/workout')} style={narrow ? undefined : { flex: 1 }} />
        <TenMinuteButton size="sm" style={narrow ? undefined : { flex: 1 }} />
      </View>
    </Card>
  )
}
