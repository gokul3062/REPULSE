import { Ionicons } from '@expo/vector-icons'
import { router } from 'expo-router'
import { Pressable, View } from 'react-native'
import Animated, { FadeInDown } from 'react-native-reanimated'
import { Button, Card, Text } from '@/components/ui'
import { PageHeader } from '@/components/layout/PageHeader'
import { Screen } from '@/components/layout/Screen'
import { haptics } from '@/lib/haptics'
import { colors, radius, space } from '@/theme'
import { SessionTimer } from '../components/SessionTimer'
import { useCheckedInToday } from '../hooks'
import { session, useWorkoutSession } from '../session/store'
import { WORKOUT_CATEGORIES, type WorkoutCategory } from '../types'

/** Workout hub: resume an in-progress session, start a new one by type, or post a quick photo check-in. */
export function WorkoutStartScreen() {
  const active = useWorkoutSession()
  const { data: doneToday } = useCheckedInToday()

  function start(category: WorkoutCategory) {
    haptics.tap()
    session.start(category)
    router.push('/workout/session')
  }

  return (
    <Screen>
      <PageHeader eyebrow={doneToday ? 'Checked in today ✓' : 'Today'} title="Start a workout" subtitle="Track sets, time and calories — finish with a live photo for your squad." />

      {active && (
        <Animated.View entering={FadeInDown.springify()}>
          <Card accent style={{ gap: space(3) }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <View>
                <Text variant="label" tone="accent">In progress · {active.category}</Text>
                <SessionTimer startedAt={active.startedAt} endedAt={active.endedAt} size="title" />
              </View>
              <Ionicons name="pulse" size={28} color={colors.accent} />
            </View>
            <View style={{ flexDirection: 'row', gap: space(2) }}>
              <Button style={{ flex: 1 }} title="Resume" onPress={() => router.push(active.endedAt ? '/workout/finish' : '/workout/session')} />
              <Button style={{ flex: 1 }} variant="danger" title="Discard" onPress={session.discard} />
            </View>
          </Card>
        </Animated.View>
      )}

      <Text variant="label" tone="muted">Choose a type</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space(3) }}>
        {WORKOUT_CATEGORIES.map((c, i) => (
          <Animated.View key={c.value} entering={FadeInDown.delay(i * 35).springify()} style={{ flexBasis: '30%', flexGrow: 1 }}>
            <Pressable
              disabled={!!active}
              onPress={() => start(c.value)}
              style={({ pressed }) => ({ opacity: active ? 0.4 : 1, aspectRatio: 1, borderRadius: radius.lg, padding: space(3), justifyContent: 'space-between', backgroundColor: pressed ? colors.surface2 : colors.surface, borderWidth: 1, borderColor: pressed ? colors.accent : colors.border })}
            >
              <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: colors.accentDim, alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name={c.icon} size={20} color={colors.accent} />
              </View>
              <Text variant="bodyStrong" numberOfLines={1}>{c.value}</Text>
            </Pressable>
          </Animated.View>
        ))}
      </View>

      <Pressable onPress={() => router.push('/workout/quick')} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: space(3), padding: space(4), borderRadius: radius.lg, borderWidth: 1, borderStyle: 'dashed', borderColor: colors.border, backgroundColor: pressed ? colors.surface : 'transparent' })}>
        <Ionicons name="camera-outline" size={22} color={colors.accent} />
        <View style={{ flex: 1 }}>
          <Text variant="bodyStrong">Quick check-in</Text>
          <Text variant="caption" tone="muted">Already trained? Just snap a photo and add the duration.</Text>
        </View>
        <Ionicons name="chevron-forward" size={18} color={colors.faint} />
      </Pressable>
    </Screen>
  )
}
