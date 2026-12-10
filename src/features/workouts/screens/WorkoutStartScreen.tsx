import { Ionicons } from '@expo/vector-icons'
import { router } from 'expo-router'
import { Pressable, ScrollView, View } from 'react-native'
import Animated, { FadeInDown } from 'react-native-reanimated'
import { Button, Card, Text } from '@/components/ui'
import { Glow } from '@/components/motion/Glow'
import { PageHeader } from '@/components/layout/PageHeader'
import { TemplateTile } from '@/features/plans/components/TemplateCard'
import { templateMeta } from '@/features/plans/format'
import { useStartTemplate, useTemplateGroups, useTodayPlan } from '@/features/plans/hooks'
import { StartHereCard } from '@/features/beginner/StartHereCard'
import { MiniBody } from '@/features/muscles'
import { Screen } from '@/components/layout/Screen'
import { haptics } from '@/lib/haptics'
import { colors, hueAlpha, hues, radius, space } from '@/theme'
import { SessionTimer } from '../components/SessionTimer'
import { useCheckedInToday } from '../hooks'
import { session, useWorkoutSession } from '../session/store'
import { WORKOUT_CATEGORIES, type WorkoutCategory } from '../types'

/** Workout hub: resume an in-progress session, start a new one by type, or post a quick photo check-in. */
export function WorkoutStartScreen() {
  const active = useWorkoutSession()
  const { data: doneToday } = useCheckedInToday()
  const today = useTodayPlan()
  const { start: startTemplate, pending } = useStartTemplate()
  const { mine, builtin } = useTemplateGroups()
  const carousel = mine.length ? mine : builtin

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
                <Text variant="label" tone="muted">In progress · {active.category}</Text>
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

      {!active && today.template && (
        <Animated.View entering={FadeInDown.springify()}>
          <Card accent style={{ gap: space(3), overflow: 'hidden' }}>
            <Glow opacity={0.08} />
            <Text variant="label" tone="muted">{today.label}</Text>
            <Text variant="display" numberOfLines={2}>{today.template.name}</Text>
            <Text tone="muted">{today.template.category} · {templateMeta(today.template)}</Text>
            <Button
              title={`Start ${today.template.name}`}
              icon={<Ionicons name="play" size={18} color={colors.accentText} />}
              loading={pending === today.template.id}
              onPress={() => startTemplate(today.template!)}
            />
            <Pressable onPress={() => router.push('/workout/plan')} hitSlop={6} style={{ alignSelf: 'center' }}>
              <Text variant="captionStrong" tone="muted">Change plan</Text>
            </Pressable>
          </Card>
        </Animated.View>
      )}
      {!active && !today.isLoading && !today.template && (
        <Pressable onPress={() => router.push('/workout/plan')} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: space(3), padding: space(4), borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, backgroundColor: pressed ? colors.surface2 : colors.surface })}>
          <Ionicons name={today.isRest ? 'bed-outline' : 'calendar-outline'} size={22} color={colors.accent} />
          <View style={{ flex: 1 }}>
            <Text variant="bodyStrong">{today.isRest ? 'Rest day' : 'Plan your week'}</Text>
            <Text variant="caption" tone="muted">{today.isRest ? 'Recover – or try a light guided mobility session.' : 'Pick a routine for each day, or rotate through A / B / C.'}</Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={colors.faint} />
        </Pressable>
      )}

      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Text variant="label" tone="muted">{mine.length ? 'Your templates' : 'Popular plans'}</Text>
        <Pressable onPress={() => router.push('/workout/templates')} hitSlop={8}>
          <Text variant="captionStrong" tone="accent">Browse plans</Text>
        </Pressable>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space(3), paddingHorizontal: space(5) }} style={{ marginHorizontal: -space(5) }}>
        <View style={{ width: space(1) }} />
        {carousel.map((t) => <TemplateTile key={t.id} template={t} onPress={() => router.push(`/workout/templates/${t.id}`)} />)}
        <Pressable onPress={() => router.push('/workout/templates/edit')} style={({ pressed }) => ({ width: 120, minHeight: 132, borderRadius: radius.lg, borderWidth: 1, borderStyle: 'dashed', borderColor: colors.border, alignItems: 'center', justifyContent: 'center', gap: space(2), backgroundColor: pressed ? colors.surface : 'transparent' })}>
          <Ionicons name="add" size={24} color={colors.accent} />
          <Text variant="captionStrong">New</Text>
        </Pressable>
        <View style={{ width: space(1) }} />
      </ScrollView>

      <Pressable onPress={() => router.push('/workout/guided')} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: space(3), padding: space(4), borderRadius: radius.lg, borderWidth: 1, borderColor: pressed ? colors.accent : colors.border, backgroundColor: pressed ? colors.surface2 : colors.surface })}>
        <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: colors.accentDim, alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name="home-outline" size={20} color={colors.accent} />
        </View>
        <View style={{ flex: 1 }}>
          <Text variant="bodyStrong">Guided home workouts</Text>
          <Text variant="caption" tone="muted">7-minute workout, mobility, core + Tabata / EMOM / AMRAP timers. No gym.</Text>
        </View>
        <Ionicons name="chevron-forward" size={18} color={colors.faint} />
      </Pressable>

      <StartHereCard always compact />

      <Pressable
        onPress={() => router.push({ pathname: '/exercises', params: { view: 'body' } })}
        accessibilityRole="button"
        accessibilityLabel="Train by muscle"
        style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: space(3), padding: space(4), borderRadius: radius.lg, backgroundColor: pressed ? colors.surface2 : colors.surface, borderWidth: 1, borderColor: hueAlpha(hues.training, 0.3) })}
      >
        <MiniBody muscles={['quads', 'chest', 'lats']} size={52} />
        <View style={{ flex: 1 }}>
          <Text variant="bodyStrong">Train by muscle</Text>
          <Text variant="caption" tone="muted">Tap a muscle on the body – see what’s fresh and every exercise for it.</Text>
        </View>
        <Ionicons name="chevron-forward" size={18} color={colors.faint} />
      </Pressable>

      <Pressable onPress={() => router.push('/exercises')} accessibilityRole="button" style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: space(3), padding: space(4), borderRadius: radius.lg, borderWidth: 1, borderColor: pressed ? colors.accent : colors.border, backgroundColor: pressed ? colors.surface2 : colors.surface })}>
        <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: colors.accentDim, alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name="library-outline" size={20} color={colors.accent} />
        </View>
        <View style={{ flex: 1 }}>
          <Text variant="bodyStrong">Exercise library</Text>
          <Text variant="caption" tone="muted">880+ exercises with pictures and steps — or create your own.</Text>
        </View>
        <Ionicons name="chevron-forward" size={18} color={colors.faint} />
      </Pressable>

      <Text variant="label" tone="muted">Or choose a type</Text>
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
