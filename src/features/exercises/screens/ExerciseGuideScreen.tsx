import { Ionicons } from '@expo/vector-icons'
import * as Speech from 'expo-speech'
import { router, useLocalSearchParams } from 'expo-router'
import { useEffect, useRef, useState } from 'react'
import { Pressable, ScrollView, View } from 'react-native'
import Animated, { FadeIn } from 'react-native-reanimated'
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context'
import { Button, EmptyState, Segmented, Skeleton, Text } from '@/components/ui'
import { MUSCLE_LABELS } from '@/features/muscles'
import { BodyTurntable } from '@/features/muscles/components/BodyTurntable'
import { celebrate } from '@/lib/celebrate'
import { haptics } from '@/lib/haptics'
import { colors, hueAlpha, hues, MAX_WIDTH, radius, space } from '@/theme'
import { GuidePlayer, type Phase } from '../components/GuidePlayer'
import { useExerciseDetail } from '../hooks'
import { exerciseVideoUrl, stillFrameUrls } from '../images'
import { equipmentLabel, groupLabel, LEVEL_LABELS } from '../types'
import { useAddToWorkout } from '../useAddToWorkout'

const PAD = space(5)
const HUE = hues.training

type Tempo = 'slow' | 'steady' | 'power'
const TEMPOS: Record<Tempo, { lift: number; lower: number; label: string }> = {
  slow: { lift: 2, lower: 3, label: 'Slow 2·3' },
  steady: { lift: 1, lower: 2, label: 'Steady 1·2' },
  power: { lift: 1, lower: 1, label: 'Power 1·1' },
}

function say(text: string, on: boolean) {
  if (!on) return
  Speech.stop()
  Speech.speak(text, { rate: 1.05, pitch: 1 })
}

function Stepper({ value, onChange }: { value: number; onChange: (n: number) => void }) {
  const btn = (icon: 'remove' | 'add', next: number) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={icon === 'add' ? 'More reps' : 'Fewer reps'}
      onPress={() => {
        haptics.tap()
        onChange(Math.max(1, Math.min(30, next)))
      }}
      hitSlop={6}
      style={({ pressed }) => ({ width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: pressed ? colors.surface3 : colors.surface2 })}
    >
      <Ionicons name={icon} size={16} color={colors.text} />
    </Pressable>
  )
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(2) }}>
      {btn('remove', value - 1)}
      <Text variant="heading" style={{ minWidth: 28, textAlign: 'center', fontVariant: ['tabular-nums'] }}>{value}</Text>
      {btn('add', value + 1)}
    </View>
  )
}

/**
 * /exercises/guide/[id] — premium guided set: the movement plays in time with a chosen tempo (licensed clip when the
 * exercise has one, frame-motion otherwise), the phase and rep are called out (voice + haptics), the cue list follows
 * along, and the target muscles are mapped. Ends with a celebration and "Add to workout".
 */
export function ExerciseGuideScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const insets = useSafeAreaInsets()
  const { data: ex, isLoading } = useExerciseDetail(id)
  const use = useAddToWorkout()

  const [tempo, setTempo] = useState<Tempo>('steady')
  const [reps, setReps] = useState(10)
  const [voice, setVoice] = useState(true)
  const [playing, setPlaying] = useState(false)
  const [phase, setPhase] = useState<Phase>('ready')
  const [rep, setRep] = useState(0)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const { lift, lower } = TEMPOS[tempo]

  // Phase clock: lift → lower → (rep done) → lift … until the target, then "done". All state changes happen in timer callbacks.
  useEffect(() => {
    if (!playing) return
    const next = (p: Phase, r: number) => {
      if (p === 'lift') {
        timer.current = setTimeout(() => {
          setPhase('lower')
          say('down', voice && tempo === 'slow')
          next('lower', r)
        }, lift * 1000)
      } else if (p === 'lower') {
        timer.current = setTimeout(() => {
          const done = r + 1
          setRep(done)
          haptics.tap()
          if (done >= reps) {
            setPhase('done')
            setPlaying(false)
            say('Set complete. Great work.', voice)
            haptics.success()
            celebrate()
            return
          }
          say(String(done), voice)
          setPhase('lift')
          next('lift', done)
        }, lower * 1000)
      }
    }
    timer.current = setTimeout(() => {
      setPhase('lift')
      next('lift', rep)
    }, 0)
    return () => clearTimeout(timer.current)
    // rep is read once when (re)starting; later reps flow through the chain
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, lift, lower, reps, voice, tempo])

  useEffect(() => () => {
    Speech.stop()
  }, [])

  const back = (
    <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace(`/exercises/${id}`))} hitSlop={12} accessibilityRole="button" accessibilityLabel="Back">
      <Ionicons name="chevron-back" size={26} color={colors.text} />
    </Pressable>
  )

  if (!ex) {
    return (
      <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.bg }}>
        <View style={{ width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center', padding: PAD, gap: space(5) }}>
          {back}
          {isLoading ? <Skeleton height={300} r={radius.xl} /> : <EmptyState title="Exercise not found" hint="It may be private or no longer exist." />}
        </View>
      </SafeAreaView>
    )
  }

  const frames = stillFrameUrls(ex)
  const video = exerciseVideoUrl(ex)
  const steps = ex.steps.length ? ex.steps : ex.instructions ? [ex.instructions] : []
  const activeStep = steps.length ? (phase === 'done' ? -1 : (rep * 2 + (phase === 'lower' ? 1 : 0)) % steps.length) : -1
  const meta = [groupLabel(ex.muscle_group), equipmentLabel(ex.equipment), ex.level && LEVEL_LABELS[ex.level]].filter(Boolean) as string[]

  const toggle = () => {
    haptics.tap()
    if (phase === 'done') {
      setRep(0)
      setPhase('ready')
      setPlaying(true)
      say('Here we go', voice)
      return
    }
    if (!playing && rep === 0) say('Here we go', voice)
    if (playing) Speech.stop()
    setPlaying((p) => !p)
  }
  const reset = () => {
    haptics.tap()
    Speech.stop()
    setPlaying(false)
    setRep(0)
    setPhase('ready')
  }

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView contentContainerStyle={{ paddingHorizontal: PAD, paddingTop: space(3), paddingBottom: space(32) }}>
        <View style={{ width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center', gap: space(6) }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(3) }}>
            {back}
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text variant="label" style={{ color: HUE }}>Guided set</Text>
              <Text variant="heading" numberOfLines={1}>{ex.name}</Text>
            </View>
          </View>

          <GuidePlayer frames={frames} video={video} phase={phase} rep={rep} reps={reps} liftS={lift} lowerS={lower} playing={playing} />

          {/* controls */}
          <View style={{ gap: space(4) }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(3) }}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={playing ? 'Pause' : phase === 'done' ? 'Go again' : 'Start guided set'}
                onPress={toggle}
                style={({ pressed }) => ({ width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.accent, transform: [{ scale: pressed ? 0.95 : 1 }] })}
              >
                <Ionicons name={playing ? 'pause' : phase === 'done' ? 'refresh' : 'play'} size={28} color={colors.accentText} style={{ marginLeft: playing || phase === 'done' ? 0 : 3 }} />
              </Pressable>
              <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                <Text variant="bodyStrong">{phase === 'done' ? `${reps} reps done 🎉` : playing ? (phase === 'lift' ? 'Drive up' : 'Control it down') : rep ? 'Paused' : 'Follow along'}</Text>
                <Text variant="caption" tone="muted">{lift}s up · {lower}s down · {reps} reps</Text>
              </View>
              <Pressable accessibilityRole="button" accessibilityLabel="Restart" onPress={reset} hitSlop={8} style={{ width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface }}>
                <Ionicons name="refresh" size={18} color={colors.muted} />
              </Pressable>
              <Pressable
                accessibilityRole="switch"
                accessibilityState={{ checked: voice }}
                accessibilityLabel="Voice count"
                onPress={() => {
                  haptics.tap()
                  if (voice) Speech.stop()
                  setVoice((v) => !v)
                }}
                hitSlop={8}
                style={{ width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: voice ? hueAlpha(HUE, 0.16) : colors.surface }}
              >
                <Ionicons name={voice ? 'volume-high' : 'volume-mute'} size={18} color={voice ? HUE : colors.muted} />
              </Pressable>
            </View>
            <Segmented
              options={(Object.keys(TEMPOS) as Tempo[]).map((k) => ({ value: k, label: TEMPOS[k].label }))}
              value={tempo}
              onChange={(t) => {
                setTempo(t)
              }}
            />
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: space(4), borderRadius: radius.lg, backgroundColor: colors.surface }}>
              <View>
                <Text variant="bodyStrong">Reps</Text>
                <Text variant="caption" tone="muted">Target for this set</Text>
              </View>
              <Stepper value={reps} onChange={setReps} />
            </View>
          </View>

          {/* muscles */}
          {(ex.primary_muscles.length > 0 || ex.secondary_muscles.length > 0) && (
            <View style={{ gap: space(3) }}>
              <Text variant="heading">Muscles worked</Text>
              <View style={{ alignItems: 'center', gap: space(4), padding: space(4), borderRadius: radius.xl, backgroundColor: colors.surface }}>
                <BodyTurntable key={ex.id} muscle={ex.primary_muscles} secondary={ex.secondary_muscles} height={220} />
                <View style={{ alignSelf: 'stretch', flexDirection: 'row', flexWrap: 'wrap', columnGap: space(4), rowGap: space(2) }}>
                  {ex.primary_muscles.map((m) => (
                    <View key={m} style={{ flexDirection: 'row', alignItems: 'center', gap: space(2) }}>
                      <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: hues.training }} />
                      <Text variant="bodyStrong" numberOfLines={1}>{MUSCLE_LABELS[m]}</Text>
                    </View>
                  ))}
                  {ex.secondary_muscles.map((m) => (
                    <View key={m} style={{ flexDirection: 'row', alignItems: 'center', gap: space(2) }}>
                      <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: '#7A4F45' }} />
                      <Text tone="muted" numberOfLines={1}>{MUSCLE_LABELS[m]}</Text>
                    </View>
                  ))}
                </View>
              </View>
            </View>
          )}

          {/* cues that follow the set */}
          {steps.length > 0 && (
            <View style={{ gap: space(3) }}>
              <Text variant="heading">Coach cues</Text>
              <View style={{ gap: space(2) }}>
                {steps.map((s, i) => {
                  const on = playing && i === activeStep
                  return (
                    <Animated.View key={i} entering={FadeIn.delay(i * 40)} style={{ flexDirection: 'row', gap: space(3), padding: space(3.5), borderRadius: radius.lg, backgroundColor: on ? hueAlpha(HUE, 0.12) : colors.surface, borderWidth: 1, borderColor: on ? hueAlpha(HUE, 0.4) : 'transparent' }}>
                      <View style={{ width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? HUE : colors.surface2 }}>
                        <Text variant="captionStrong" style={{ color: on ? colors.accentText : colors.muted }}>{i + 1}</Text>
                      </View>
                      <Text style={{ flex: 1, minWidth: 0, color: on ? colors.text : colors.muted }}>{s}</Text>
                    </Animated.View>
                  )
                })}
              </View>
            </View>
          )}

          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space(2) }}>
            {meta.map((m) => (
              <View key={m} style={{ paddingHorizontal: space(3), paddingVertical: space(1.5), borderRadius: radius.pill, backgroundColor: colors.surface }}>
                <Text variant="caption" tone="muted">{m}</Text>
              </View>
            ))}
          </View>
        </View>
      </ScrollView>

      <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: PAD, paddingTop: space(3), paddingBottom: insets.bottom + space(4), backgroundColor: colors.bg }}>
        <View style={{ width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center' }}>
          <Button title={use.already(ex.id) ? 'Add to workout again' : use.label} icon={<Ionicons name={use.inSession ? 'add' : 'play'} size={18} color={colors.accentText} />} onPress={() => use.run(ex)} />
        </View>
      </View>
    </SafeAreaView>
  )
}
