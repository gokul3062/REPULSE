import { Ionicons } from '@expo/vector-icons'
import { router } from 'expo-router'
import { useEffect } from 'react'
import { Pressable, useWindowDimensions, View } from 'react-native'
import Animated, { ZoomIn } from 'react-native-reanimated'
import { ProgressRing } from '@/components/motion/SuccessRing'
import { Card, Skeleton, Text } from '@/components/ui'
import type { Mission } from '@/features/engagement/types'
import { celebrate } from '@/lib/celebrate'
import { haptics } from '@/lib/haptics'
import { colors, radius, space } from '@/theme'
import { compact, useDayFlag } from '../hooks'

type IconName = keyof typeof Ionicons.glyphMap
const TRAINING = ['workout', 'early_bird', 'long_session', 'active_45']

function MissionChip({ m, onPress }: { m: Mission; onPress?: () => void }) {
  const narrow = useWindowDimensions().width < 360
  const icon = (m.icon in Ionicons.glyphMap ? m.icon : 'flag') as IconName
  const progress = m.target > 1 ? `${compact(m.progress)}/${compact(m.target)}` : m.done ? 'Done' : 'To do'
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${m.title}. ${m.done ? 'Done' : `${m.progress} of ${m.target}`}. ${m.xp} XP`}
      onPress={() => {
        haptics.tap()
        onPress?.()
      }}
      style={{
        flex: 1,
        minWidth: 0,
        alignItems: 'center',
        gap: space(1.5),
        paddingVertical: space(3),
        paddingHorizontal: narrow ? space(0.5) : space(1.5),
        borderRadius: radius.md,
        borderWidth: 1,
        borderColor: m.done ? 'rgba(163, 214, 79,0.45)' : colors.border,
        backgroundColor: m.done ? colors.accentDim : colors.surface2,
      }}
    >
      <ProgressRing value={m.progress / Math.max(1, m.target)} size={narrow ? 40 : 44} stroke={4}>
        {m.done ? (
          <Animated.View entering={ZoomIn.springify()}>
            <Ionicons name="checkmark" size={20} color={colors.accent} />
          </Animated.View>
        ) : (
          <Ionicons name={icon} size={17} color={colors.muted} />
        )}
      </ProgressRing>
      <Text variant="captionStrong" numberOfLines={2} style={{ textAlign: 'center', fontSize: narrow ? 11 : 12, lineHeight: narrow ? 14 : 15, minHeight: narrow ? 28 : 30 }}>{m.title}</Text>
      <Text variant="caption" tone="muted" numberOfLines={1} style={{ fontSize: 11, lineHeight: 14, fontVariant: ['tabular-nums'] }}>{progress}</Text>
      <Text variant="label" tone={m.done ? 'accent' : 'faint'} style={{ letterSpacing: 0.6 }}>+{m.xp} XP</Text>
    </Pressable>
  )
}

/** Three deterministic daily missions; finishing all three banks +50 XP and celebrates once per day. */
export function MissionsCard({ missions, loading, day, squadId }: { missions?: Mission[]; loading: boolean; day: string; squadId?: string }) {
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
    if (TRAINING.includes(m.key)) return () => router.navigate('/workout')
    if (m.key === 'message' && squadId) return () => router.navigate({ pathname: '/squads/[squadId]', params: { squadId } })
    return undefined
  }

  return (
    <Card style={{ gap: space(3) }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(2) }}>
        <Ionicons name="flag" size={16} color={colors.accent} />
        <Text variant="heading" style={{ flex: 1 }}>Daily missions</Text>
        <View style={{ borderRadius: radius.pill, paddingHorizontal: space(2.5), paddingVertical: space(1), backgroundColor: allDone ? colors.accent : colors.surface2 }}>
          <Text variant="captionStrong" tone={allDone ? 'onAccent' : 'muted'}>{doneCount}/3</Text>
        </View>
      </View>
      {loading || !missions ? (
        <View style={{ flexDirection: 'row', gap: space(2) }}>
          {[0, 1, 2].map((i) => (
            <View key={i} style={{ flex: 1 }}>
              <Skeleton height={132} r={radius.md} />
            </View>
          ))}
        </View>
      ) : (
        <View style={{ flexDirection: 'row', gap: space(2) }}>
          {missions.map((m) => (
            <MissionChip key={m.key} m={m} onPress={actionFor(m)} />
          ))}
        </View>
      )}
      <Text variant="caption" tone={allDone ? 'accent' : 'muted'}>
        {allDone ? 'All three done. +50 XP bonus banked 🎉 New missions tomorrow.' : 'Finish all three for a +50 XP bonus.'}
      </Text>
    </Card>
  )
}
