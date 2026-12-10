import { Ionicons } from '@expo/vector-icons'
import { useEffect, useState } from 'react'
import { Pressable, View } from 'react-native'
import Animated, { FadeIn, LinearTransition, ZoomIn } from 'react-native-reanimated'
import { Card, Skeleton, Text } from '@/components/ui'
import { ProgressBar } from '@/features/home/components/ProgressBar'
import { useDayFlag } from '@/features/home/hooks'
import { celebrate } from '@/lib/celebrate'
import { haptics } from '@/lib/haptics'
import { colors, radius, space } from '@/theme'
import { iconFor, monthlyProgress } from '../format'
import { useMonthlyChallenges } from '../hooks'
import type { MonthlyChallenge } from '../types'

function Row({ c, index }: { c: MonthlyChallenge; index: number }) {
  return (
    <Animated.View entering={FadeIn.delay(index * 60).duration(260)} style={{ gap: space(2) }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(2.5) }}>
        <View style={{ width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: c.done ? colors.accentDim : colors.surface2 }}>
          {c.done ? (
            <Animated.View entering={ZoomIn.springify()}>
              <Ionicons name="checkmark" size={17} color={colors.accent} />
            </Animated.View>
          ) : (
            <Ionicons name={iconFor(c.icon)} size={15} color={colors.muted} />
          )}
        </View>
        <Text variant="captionStrong" numberOfLines={2} style={{ flex: 1, minWidth: 0 }}>{c.title}</Text>
        <Text variant="captionStrong" tone={c.done ? 'accent' : 'muted'} style={{ fontVariant: ['tabular-nums'] }}>
          {monthlyProgress(c.unit, c.progress, c.target)}
        </Text>
      </View>
      <ProgressBar value={c.progress / Math.max(1, c.target)} height={8} delay={150 + index * 80} />
    </Animated.View>
  )
}

/**
 * Home card: this month's three personal challenges (deterministic per member and month, targets sized from the
 * weekly goal). Collapsible; celebrates once when all three are done.
 */
export function MonthlyChallengesCard() {
  const { data, isLoading, error } = useMonthlyChallenges()
  const [open, setOpen] = useState(true)
  const done = data?.filter((c) => c.done).length ?? 0
  const allDone = !!data?.length && done === data.length
  const [celebrated, markCelebrated] = useDayFlag('monthly-challenges-celebrated', data?.[0]?.month_start)

  useEffect(() => {
    if (allDone && celebrated === false) {
      celebrate()
      markCelebrated()
    }
  }, [allDone, celebrated, markCelebrated])

  if (error) return null
  const daysLeft = data?.[0]?.days_left ?? 0
  const monthName = data?.[0] ? new Date(`${data[0].month_start}T12:00:00`).toLocaleDateString(undefined, { month: 'long' }) : ''

  return (
    <Card style={{ gap: space(3) }}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={`This month’s challenges, ${done} of 3 done. ${open ? 'Collapse' : 'Expand'}`}
        onPress={() => {
          haptics.tap()
          setOpen((o) => !o)
        }}
        style={{ flexDirection: 'row', alignItems: 'center', gap: space(2) }}
      >
        <Ionicons name="calendar" size={16} color={colors.accent} />
        <Text variant="heading" style={{ flex: 1 }} numberOfLines={1}>{monthName ? `${monthName} challenges` : 'This month'}</Text>
        <View style={{ borderRadius: radius.pill, paddingHorizontal: space(2.5), paddingVertical: space(1), backgroundColor: allDone ? colors.accent : colors.surface2 }}>
          <Text variant="captionStrong" tone={allDone ? 'onAccent' : 'muted'}>{done}/3</Text>
        </View>
        <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={16} color={colors.muted} />
      </Pressable>

      {isLoading || !data ? (
        <View style={{ gap: space(3) }}>
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} height={38} r={radius.sm} />
          ))}
        </View>
      ) : open ? (
        <Animated.View layout={LinearTransition.duration(220)} style={{ gap: space(3.5) }}>
          {data.map((c, i) => (
            <Row key={c.key} c={c} index={i} />
          ))}
        </Animated.View>
      ) : (
        <Animated.View entering={FadeIn.duration(200)} style={{ flexDirection: 'row', gap: space(2) }}>
          {data.map((c) => (
            <View key={c.key} style={{ flex: 1 }}>
              <ProgressBar value={c.progress / Math.max(1, c.target)} height={6} delay={0} />
            </View>
          ))}
        </Animated.View>
      )}

      <Text variant="caption" tone={allDone ? 'accent' : 'muted'}>
        {allDone
          ? 'All three done this month. That’s consistency 🎉'
          : `${daysLeft === 0 ? 'Last day of the month' : `${daysLeft} day${daysLeft === 1 ? '' : 's'} left`} · sized to your weekly goal. Every bit counts.`}
      </Text>
    </Card>
  )
}
