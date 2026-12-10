import { Ionicons } from '@expo/vector-icons'
import { router } from 'expo-router'
import { useEffect, useState } from 'react'
import { type LayoutChangeEvent, Pressable, ScrollView, View } from 'react-native'
import Animated, { ZoomIn } from 'react-native-reanimated'
import { Skeleton, Text } from '@/components/ui'
import type { Mission } from '@/features/engagement/types'
import { celebrate } from '@/lib/celebrate'
import { haptics } from '@/lib/haptics'
import { colors, glass, hueAlpha, hues, radius, space } from '@/theme'
import { compact, useDayFlag } from '../hooks'

type IconName = keyof typeof Ionicons.glyphMap
const TRAINING = ['workout', 'early_bird', 'long_session', 'active_45']
const HUE = hues.missions

function MissionCard({ m, width, onPress }: { m: Mission; width: number; onPress?: () => void }) {
  const icon = (m.icon in Ionicons.glyphMap ? m.icon : 'flag') as IconName
  const pct = Math.min(1, m.progress / Math.max(1, m.target))
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${m.title}. ${m.done ? 'Done' : `${m.progress} of ${m.target}`}. ${m.xp} XP`}
      onPress={() => {
        haptics.tap()
        onPress?.()
      }}
      style={({ pressed }) => ({ width, padding: space(5), gap: space(4), borderRadius: radius.xl, backgroundColor: m.done ? hueAlpha(HUE, 0.12) : colors.surface, opacity: pressed ? 0.85 : 1 })}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <View style={{ width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: hueAlpha(HUE, 0.16) }}>
          {m.done ? (
            <Animated.View entering={ZoomIn.springify()}>
              <Ionicons name="checkmark" size={20} color={HUE} />
            </Animated.View>
          ) : (
            <Ionicons name={icon} size={19} color={HUE} />
          )}
        </View>
        <Text variant="captionStrong" style={{ color: HUE }}>+{m.xp} XP</Text>
      </View>
      <View style={{ gap: space(1) }}>
        <Text variant="heading" numberOfLines={1}>{m.title}</Text>
        <Text variant="caption" tone="muted" numberOfLines={1}>
          {m.done ? 'Done – nice.' : m.target > 1 ? `${compact(m.progress)} of ${compact(m.target)}` : onPress ? 'Tap to start' : 'Not yet'}
        </Text>
      </View>
      <View style={{ height: 6, borderRadius: radius.pill, backgroundColor: glass.fillStrong, overflow: 'hidden' }}>
        <View style={{ width: `${pct * 100}%`, height: '100%', borderRadius: radius.pill, backgroundColor: HUE }} />
      </View>
    </Pressable>
  )
}

/**
 * Daily missions as a swipeable carousel (cards ~82 % wide so the next one peeks). Finishing all three banks
 * +50 XP and celebrates once per day. Amber = missions everywhere in the app.
 */
export function MissionsCarousel({ missions, loading, day, squadId }: { missions?: Mission[]; loading: boolean; day: string; squadId?: string }) {
  const [width, setWidth] = useState(0)
  const doneCount = missions?.filter((m) => m.done).length ?? 0
  const allDone = !!missions?.length && doneCount === missions.length
  const [celebrated, markCelebrated] = useDayFlag('missions-celebrated', day)

  useEffect(() => {
    if (allDone && celebrated === false) {
      celebrate()
      markCelebrated()
    }
  }, [allDone, celebrated, markCelebrated])

  const actionFor = (m: Mission) => {
    if (m.done) return undefined
    if (TRAINING.includes(m.key)) return () => router.navigate('/workout')
    if (m.key === 'message' && squadId) return () => router.navigate({ pathname: '/squads/[squadId]', params: { squadId } })
    return undefined
  }

  const card = Math.max(220, Math.round(width * 0.82))
  return (
    <View onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)} style={{ gap: space(3) }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Text variant="heading">Today’s missions</Text>
        <Text variant="captionStrong" style={{ color: allDone ? HUE : colors.muted }}>{allDone ? '+50 XP bonus banked 🎉' : `${doneCount} of 3 · all = +50 XP`}</Text>
      </View>
      {width > 0 && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          snapToInterval={card + space(3)}
          decelerationRate="fast"
          style={{ marginHorizontal: -space(5) }}
          contentContainerStyle={{ paddingHorizontal: space(5), gap: space(3) }}
        >
          {loading || !missions
            ? [0, 1].map((i) => <Skeleton key={i} width={card} height={150} r={radius.xl} />)
            : [...missions].sort((a, b) => Number(a.done) - Number(b.done)).map((m) => <MissionCard key={m.key} m={m} width={card} onPress={actionFor(m)} />)}
        </ScrollView>
      )}
    </View>
  )
}
