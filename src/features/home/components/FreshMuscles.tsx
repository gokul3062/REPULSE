import { Ionicons } from '@expo/vector-icons'
import { router } from 'expo-router'
import { Pressable, ScrollView, View } from 'react-native'
import { Text } from '@/components/ui'
import { MiniBody } from '@/features/muscles'
import { MUSCLE_LABELS, rampColor } from '@/features/muscles/data'
import { useMuscleStats } from '@/features/muscles/hooks'
import { haptics } from '@/lib/haptics'
import { colors, radius, space } from '@/theme'

/**
 * "Ready to train": the muscles that are fully recovered and have waited longest, lit on a mini body. Tap one →
 * every exercise for it; "Muscles" → the library's body view. Hidden until there's training history.
 */
export function FreshMuscles() {
  const { data } = useMuscleStats(28)
  if (!data?.length || data.every((s) => s.lastTrained === null)) return null
  const fresh = data
    .filter((s) => s.recovery >= 90)
    .sort((a, b) => (b.daysSince ?? 99) - (a.daysSince ?? 99))
    .slice(0, 5)
  if (!fresh.length) return null

  return (
    <View style={{ gap: space(3) }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Text variant="heading">Ready to train</Text>
        <Pressable
          accessibilityRole="link"
          onPress={() => {
            haptics.tap()
            router.push({ pathname: '/exercises', params: { view: 'body' } })
          }}
          hitSlop={8}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}
        >
          <Text variant="captionStrong" tone="muted">All muscles</Text>
          <Ionicons name="chevron-forward" size={14} color={colors.muted} />
        </Pressable>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(3), padding: space(3.5), borderRadius: radius.xl, backgroundColor: colors.surface }}>
        <MiniBody muscles={fresh.map((s) => s.muscle)} size={84} />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space(2), paddingRight: space(1) }} style={{ flex: 1 }}>
          {fresh.map((s) => (
            <Pressable
              key={s.muscle}
              accessibilityRole="button"
              accessibilityLabel={`${MUSCLE_LABELS[s.muscle]} exercises`}
              onPress={() => {
                haptics.tap()
                router.push({ pathname: '/exercises', params: { muscle: s.muscle } })
              }}
              style={({ pressed }) => ({ gap: 2, paddingHorizontal: space(3), paddingVertical: space(2.5), borderRadius: radius.lg, backgroundColor: pressed ? colors.surface3 : colors.surface2 })}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: rampColor('recovery', s.recovery / 100) }} />
                <Text variant="captionStrong" numberOfLines={1}>{MUSCLE_LABELS[s.muscle]}</Text>
              </View>
              <Text variant="caption" tone="faint" style={{ fontSize: 11 }}>{s.daysSince == null ? 'not yet trained' : s.daysSince === 0 ? 'trained today' : `${s.daysSince}d rest`}</Text>
            </Pressable>
          ))}
        </ScrollView>
      </View>
    </View>
  )
}
