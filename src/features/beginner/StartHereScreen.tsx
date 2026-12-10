import { Ionicons } from '@expo/vector-icons'
import { LinearGradient } from 'expo-linear-gradient'
import { router } from 'expo-router'
import { useState } from 'react'
import { Pressable, ScrollView, View } from 'react-native'
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated'
import { SafeAreaView } from 'react-native-safe-area-context'
import { Button, Skeleton, Text } from '@/components/ui'
import { ExerciseThumb } from '@/features/exercises/components/ExerciseThumb'
import { useExerciseLibrary } from '@/features/exercises/hooks'
import { useStartTemplate, useTemplateGroups } from '@/features/plans/hooks'
import { haptics } from '@/lib/haptics'
import { colors, hueAlpha, hues, MAX_WIDTH, radius, space } from '@/theme'
import { BASICS, GLOSSARY, KEY_MOVES, STARTER_PLAN } from './content'

const PAD = space(5)

function Step({ n, title, hint, hue, children }: { n: number; title: string; hint: string; hue: string; children: React.ReactNode }) {
  return (
    <Animated.View entering={FadeInDown.delay(n * 60).duration(360)} style={{ gap: space(3) }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(3) }}>
        <View style={{ width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: hueAlpha(hue, 0.18) }}>
          <Text variant="captionStrong" style={{ color: hue }}>{n}</Text>
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text variant="heading">{title}</Text>
          <Text variant="caption" tone="muted">{hint}</Text>
        </View>
      </View>
      {children}
    </Animated.View>
  )
}

/**
 * /start-here — the beginner path: (1) a starter plan with one-tap start, (2) six key moves (one per movement
 * pattern, each with an easier alternative) that open the guided set, (3) gym basics, (4) a mini glossary.
 */
export function StartHereScreen() {
  const { data: library, isLoading: libLoading } = useExerciseLibrary()
  const { builtin, isLoading: plansLoading } = useTemplateGroups()
  const { start, pending } = useStartTemplate()
  const [showAlt, setShowAlt] = useState(false)
  const [openBasic, setOpenBasic] = useState<number | null>(0)
  const plan = builtin.find((t) => t.name === STARTER_PLAN)
  const find = (name: string) => library?.find((e) => e.name === name)

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView contentContainerStyle={{ paddingHorizontal: PAD, paddingTop: space(3), paddingBottom: space(28) }}>
        <View style={{ width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center', gap: space(8) }}>
          <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} hitSlop={12} accessibilityRole="button" accessibilityLabel="Back">
            <Ionicons name="chevron-back" size={26} color={colors.text} />
          </Pressable>

          {/* hero */}
          <Animated.View entering={FadeIn.duration(400)} style={{ borderRadius: radius.xl, overflow: 'hidden', backgroundColor: colors.surface }}>
            <LinearGradient colors={[hueAlpha(hues.steps, 0.28), hueAlpha(hues.squad, 0.08)]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ padding: space(5), gap: space(2) }}>
              <Text variant="label" style={{ color: hues.steps }}>New to the gym?</Text>
              <Text variant="display" style={{ fontSize: 36, lineHeight: 38 }}>Start here.</Text>
              <Text tone="muted">A simple path for your first weeks: one plan, six moves, and the rules that matter. Ten minutes to read, months of progress.</Text>
            </LinearGradient>
          </Animated.View>

          {/* 1 · plan */}
          <Step n={1} title="Your first plan" hint="Full body, 2–3 times a week, a rest day between." hue={hues.training}>
            {plansLoading ? (
              <Skeleton height={96} r={radius.lg} />
            ) : plan ? (
              <View style={{ gap: space(3), padding: space(4), borderRadius: radius.lg, backgroundColor: colors.surface }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(3) }}>
                  <View style={{ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: hueAlpha(hues.training, 0.16) }}>
                    <Ionicons name="barbell" size={20} color={hues.training} />
                  </View>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text variant="bodyStrong">{plan.name}</Text>
                    <Text variant="caption" tone="muted">{plan.exercises.length} exercises{plan.est_minutes ? ` · ~${plan.est_minutes} min` : ''}</Text>
                  </View>
                </View>
                <View style={{ flexDirection: 'row', gap: space(2) }}>
                  <View style={{ flex: 1 }}>
                    <Button size="sm" variant="secondary" title="See plan" onPress={() => router.push({ pathname: '/workout/templates/[id]', params: { id: plan.id } })} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Button size="sm" title="Start it" loading={pending === plan.id} icon={<Ionicons name="flash" size={16} color={colors.accentText} />} onPress={() => start(plan)} />
                  </View>
                </View>
              </View>
            ) : (
              <Button variant="secondary" title="Browse plans" onPress={() => router.push('/workout/templates')} />
            )}
          </Step>

          {/* 2 · key moves */}
          <Step n={2} title="Learn six key moves" hint="One per movement pattern – together they train your whole body." hue={hues.steps}>
            <View style={{ flexDirection: 'row', gap: space(2) }}>
              {[false, true].map((alt) => (
                <Pressable
                  key={String(alt)}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: showAlt === alt }}
                  onPress={() => {
                    haptics.tap()
                    setShowAlt(alt)
                  }}
                  style={{ paddingHorizontal: space(3.5), paddingVertical: space(2), borderRadius: radius.pill, backgroundColor: showAlt === alt ? colors.accent : colors.surface }}
                >
                  <Text variant="captionStrong" tone={showAlt === alt ? 'onAccent' : 'muted'}>{alt ? 'Easier / machine' : 'Recommended'}</Text>
                </Pressable>
              ))}
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: space(3) }}>
              {KEY_MOVES.map((k) => {
                const ex = find(showAlt ? k.alt : k.name)
                return (
                  <Pressable
                    key={k.pattern}
                    accessibilityRole="button"
                    accessibilityLabel={`${k.pattern}: ${ex?.name ?? k.name}. Start guided set`}
                    disabled={!ex}
                    onPress={() => ex && router.push({ pathname: '/exercises/guide/[id]', params: { id: ex.id } })}
                    style={({ pressed }) => ({ width: '48.5%', gap: space(2), padding: space(2), borderRadius: radius.lg, backgroundColor: pressed ? colors.surface2 : colors.surface })}
                  >
                    {libLoading || !ex ? <Skeleton height={100} r={radius.md} /> : <ExerciseThumb ex={ex} />}
                    <View style={{ paddingHorizontal: space(1), paddingBottom: space(1), gap: 2 }}>
                      <Text variant="label" style={{ color: hues.steps }}>{k.pattern}</Text>
                      <Text variant="captionStrong" numberOfLines={2} style={{ minHeight: 34 }}>{ex?.name ?? k.name}</Text>
                      <Text variant="caption" tone="muted" numberOfLines={2} style={{ fontSize: 11, lineHeight: 15 }}>{k.why}</Text>
                    </View>
                  </Pressable>
                )
              })}
            </View>
            <Text variant="caption" tone="faint">Tap a move for a guided set with tempo and voice count.</Text>
          </Step>

          {/* 3 · basics */}
          <Step n={3} title="Gym basics" hint="The rules that matter most in your first months." hue={hues.missions}>
            <View style={{ gap: space(2) }}>
              {BASICS.map((b, i) => {
                const open = openBasic === i
                return (
                  <Pressable
                    key={b.title}
                    accessibilityRole="button"
                    accessibilityState={{ expanded: open }}
                    onPress={() => {
                      haptics.tap()
                      setOpenBasic(open ? null : i)
                    }}
                    style={{ gap: space(2), padding: space(3.5), borderRadius: radius.lg, backgroundColor: open ? hueAlpha(hues.missions, 0.1) : colors.surface }}
                  >
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(3) }}>
                      <Ionicons name={b.icon} size={18} color={hues.missions} />
                      <Text variant="bodyStrong" style={{ flex: 1, minWidth: 0 }}>{b.title}</Text>
                      <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={16} color={colors.faint} />
                    </View>
                    {open && (
                      <Animated.View entering={FadeIn.duration(200)}>
                        <Text tone="muted" style={{ paddingLeft: space(8) }}>{b.body}</Text>
                      </Animated.View>
                    )}
                  </Pressable>
                )
              })}
            </View>
          </Step>

          {/* 4 · glossary */}
          <Step n={4} title="Speak gym" hint="Words you’ll see in the app and hear on the floor." hue={hues.squad}>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: space(2) }}>
              {GLOSSARY.map((g) => (
                <View key={g.term} style={{ width: '48.5%', gap: 2, padding: space(3.5), borderRadius: radius.lg, backgroundColor: colors.surface }}>
                  <Text variant="bodyStrong" style={{ color: hues.squad }}>{g.term}</Text>
                  <Text variant="caption" tone="muted">{g.meaning}</Text>
                </View>
              ))}
            </View>
          </Step>

          <Text variant="caption" tone="faint">General guidance for healthy adults, not medical advice. If you have an injury or condition, check with a professional first.</Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  )
}
