import { router } from 'expo-router'
import { useMemo } from 'react'
import { Pressable, ScrollView, useWindowDimensions, View } from 'react-native'
import Animated, { FadeIn } from 'react-native-reanimated'
import { Text } from '@/components/ui'
import { BODY_MAP_RATIO, BodyMap } from '@/features/muscles/components/BodyMap'
import { MUSCLE_LABELS, rampColor, valuesForMode } from '@/features/muscles/data'
import { useMuscleStats } from '@/features/muscles/hooks'
import { MUSCLES, type Muscle } from '@/features/muscles/types'
import { haptics } from '@/lib/haptics'
import { colors, MAX_WIDTH, radius, space } from '@/theme'
import { StartHereCard } from '@/features/beginner/StartHereCard'
import type { LibraryExercise } from '../types'

const PAD = space(5)

/**
 * Library "Body" view: tap a muscle on the body (tinted by recovery – green = fresh, red = still recovering) or in
 * the grid below to see every exercise for it. The quickest way to answer "what can I train today?".
 */
export function BodyBrowse({ list, onPick }: { list: readonly LibraryExercise[]; onPick: (m: Muscle) => void }) {
  const { width } = useWindowDimensions()
  const { data: stats } = useMuscleStats(28)
  const recovery = useMemo(() => valuesForMode(stats ?? [], 'recovery'), [stats])
  const counts = useMemo(() => {
    const c = new Map<Muscle, number>()
    for (const e of list) for (const m of e.primary_muscles) c.set(m, (c.get(m) ?? 0) + 1)
    return c
  }, [list])
  const byMuscle = useMemo(() => new Map((stats ?? []).map((s) => [s.muscle, s])), [stats])
  const inner = Math.min(width, MAX_WIDTH) - PAD * 2 - space(8)
  const size = Math.round(Math.min(380, inner / BODY_MAP_RATIO))
  // Fresh first: fully recovered + longest since trained float to the top.
  const muscles = [...MUSCLES].filter((m) => counts.get(m)).sort((a, b) => {
    const ra = byMuscle.get(a)?.recovery ?? 100
    const rb = byMuscle.get(b)?.recovery ?? 100
    return rb - ra || (byMuscle.get(b)?.daysSince ?? 999) - (byMuscle.get(a)?.daysSince ?? 999)
  })

  const pick = (m: Muscle) => {
    haptics.tap()
    onPick(m)
  }

  return (
    <ScrollView contentContainerStyle={{ paddingHorizontal: PAD, paddingBottom: space(28), gap: space(5), width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center' }}>
      <StartHereCard compact />
      <Animated.View entering={FadeIn.duration(260)} style={{ alignItems: 'center', gap: space(3), paddingVertical: space(5), borderRadius: radius.xl, backgroundColor: colors.surface }}>
        <BodyMap values={recovery} mode="recovery" size={size} onPressMuscle={pick} />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(3) }}>
          {[
            [rampColor('recovery', 1), 'Fresh'],
            [rampColor('recovery', 0.5), 'Recovering'],
            [rampColor('recovery', 0), 'Sore'],
          ].map(([c, l]) => (
            <View key={l} style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
              <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: c }} />
              <Text variant="caption" tone="muted" style={{ fontSize: 12 }}>{l}</Text>
            </View>
          ))}
        </View>
        <Text variant="caption" tone="faint">Tap a muscle to see its exercises</Text>
      </Animated.View>

      <View style={{ gap: space(3) }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Text variant="heading">Every muscle</Text>
          <Pressable onPress={() => router.push('/muscles')} hitSlop={8} accessibilityRole="link">
            <Text variant="captionStrong" tone="muted">Full muscle map ›</Text>
          </Pressable>
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: space(2.5) }}>
          {muscles.map((m) => {
            const st = byMuscle.get(m)
            const rec = st?.recovery ?? 100
            return (
              <Pressable
                key={m}
                accessibilityRole="button"
                accessibilityLabel={`${MUSCLE_LABELS[m]}, ${counts.get(m)} exercises, ${rec}% recovered`}
                onPress={() => pick(m)}
                style={({ pressed }) => ({ width: '48.5%', flexDirection: 'row', alignItems: 'center', gap: space(2.5), padding: space(3.5), borderRadius: radius.lg, backgroundColor: pressed ? colors.surface2 : colors.surface })}
              >
                <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: rampColor('recovery', rec / 100) }} />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text variant="bodyStrong" numberOfLines={1}>{MUSCLE_LABELS[m]}</Text>
                  <Text variant="caption" tone="muted" numberOfLines={1} style={{ fontSize: 12 }}>
                    {counts.get(m)} moves{st?.daysSince != null ? ` · ${st.daysSince === 0 ? 'today' : `${st.daysSince}d ago`}` : ''}
                  </Text>
                </View>
              </Pressable>
            )
          })}
        </View>
      </View>
    </ScrollView>
  )
}
