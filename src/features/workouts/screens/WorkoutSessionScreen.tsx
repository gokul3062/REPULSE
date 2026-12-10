import { useKeepAwake } from 'expo-keep-awake'
import { Redirect, router } from 'expo-router'
import { useRef, useState, type ComponentRef } from 'react'
import { KeyboardAvoidingView, Platform, ScrollView, useWindowDimensions, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { Button, Card, EmptyState, Input, Text } from '@/components/ui'
import { colors, MAX_WIDTH, space } from '@/theme'
import { estimateCalories } from '../calories'
import { ExerciseCard, type SupersetInfo } from '../components/ExerciseCard'
import { ExercisePicker } from '../components/ExercisePicker'
import { REST_BAR_SPACE, RestBar } from '../components/RestBar'
import { SessionHeader } from '../components/SessionHeader'
import { useExerciseHistories, useExercises } from '../hooks'
import { sessionProgress } from '../session/math'
import { session, useWorkoutSession, type SessionExercise, type WorkoutSession } from '../session/store'
import { WORKOUT_CATEGORIES } from '../types'
import { useUnits } from '../units'

const PAD_TOP = space(3)

/** Live logging screen: fixed header (pager, clock, sets, volume), exercise cards with steppers, sticky rest bar. */
export function WorkoutSessionScreen() {
  useKeepAwake()
  const s = useWorkoutSession()
  if (!s) return <Redirect href="/workout" />
  return <Live s={s} />
}

function Live({ s }: { s: WorkoutSession }) {
  const units = useUnits()
  const { width } = useWindowDimensions()
  const compact = width < 360
  const [picking, setPicking] = useState(false)
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null)
  const positions = useRef(new Map<string, number>())
  const { data: library } = useExercises()
  const equipment = new Map((library ?? []).map((e) => [e.id, e.equipment]))
  const histories = useExerciseHistories(s.exercises.map((e) => e.exercise.id))
  const cat = WORKOUT_CATEGORIES.find((c) => c.value === s.category)
  const progress = sessionProgress(s.exercises, histories.data, units.toKg)
  const supersets = supersetInfo(s.exercises)
  const resting = s.restEndsAt != null || s.restPausedMs != null
  const setUnits = { metric: units.metric, toKg: units.toKg, weightUnit: units.weightUnit, distanceUnit: units.distanceUnit }

  function jump(i: number) {
    const y = positions.current.get(s.exercises[i]?.key ?? '')
    if (y != null) scroll.current?.scrollTo({ y: Math.max(0, y + PAD_TOP - space(2)), animated: true })
  }

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.bg }}>
      <SessionHeader
        title={s.templateName ? `${s.templateName} · ${s.category}` : s.category}
        startedAt={s.startedAt}
        endedAt={s.endedAt}
        kcal={(sec) => estimateCalories(s.category, units.weightKg, sec / 60)}
        exercises={s.exercises}
        sets={{ done: progress.done, total: progress.total }}
        volume={{ done: progress.volumeKg / units.toKg, planned: progress.plannedKg / units.toKg, unit: units.weightUnit }}
        onBack={() => router.back()}
        onFinish={() => {
          session.finish()
          router.push('/workout/finish')
        }}
        onJump={jump}
      />

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView ref={scroll} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: compact ? space(3) : space(4), paddingTop: PAD_TOP, paddingBottom: resting ? REST_BAR_SPACE + space(6) : space(28) }}>
          <View style={{ width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center', gap: space(4) }}>
            {!cat?.logsExercises && (
              <Card style={{ gap: space(2) }}>
                <Text variant="bodyStrong">Distance ({units.distanceUnit})</Text>
                <Input placeholder="e.g. 5.2" keyboardType="decimal-pad" value={s.distance} onChangeText={(v) => session.setDistance(v.replace(/[^0-9.]/g, ''))} />
                <Text variant="caption" tone="muted">Optional. Exercises below are optional for {s.category.toLowerCase()} too.</Text>
              </Card>
            )}

            {s.exercises.length === 0 && cat?.logsExercises && (
              <EmptyState title="No exercises yet" hint="Add your first exercise. We’ll show what you lifted last time and start a rest timer when you tick a set." />
            )}

            {s.exercises.map((e) => (
              <ExerciseCard
                key={e.key}
                item={e}
                units={setUnits}
                superset={supersets.get(e.key)}
                history={histories.data.get(e.exercise.id)}
                historyLoading={histories.pending.has(e.exercise.id)}
                equipment={e.exercise.equipment ?? equipment.get(e.exercise.id)}
                compact={compact}
                onLayout={(ev) => positions.current.set(e.key, ev.nativeEvent.layout.y)}
              />
            ))}

            <Button variant="secondary" title="+ Add exercise" onPress={() => setPicking(true)} />
            <Button
              variant="ghost"
              title="Discard workout"
              onPress={() => {
                session.discard()
                router.replace('/workout')
              }}
            />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      {resting && <RestBar endsAt={s.restEndsAt} pausedMs={s.restPausedMs ?? null} totalSec={s.restTotalSec ?? 90} />}

      <ExercisePicker
        visible={picking}
        onClose={() => setPicking(false)}
        onPick={(ex) => {
          session.addExercise({ id: ex.id, name: ex.name, muscle_group: ex.muscle_group, tracking: ex.tracking, equipment: ex.equipment })
          setPicking(false)
        }}
      />
    </SafeAreaView>
  )
}

/** Consecutive exercises sharing a superset group → labels A, B … and who rests / who is next. */
function supersetInfo(exercises: SessionExercise[]) {
  const out = new Map<string, SupersetInfo>()
  let label = 0
  for (let i = 0; i < exercises.length; ) {
    const g = exercises[i].superset
    let j = i + 1
    while (g != null && j < exercises.length && exercises[j].superset === g) j++
    if (j - i > 1) {
      const name = String.fromCharCode(65 + (label++ % 26))
      for (let k = i; k < j; k++) {
        const last = k === j - 1
        out.set(exercises[k].key, { label: name, last, next: last ? undefined : exercises[k + 1].exercise.name })
      }
    }
    i = j
  }
  return out
}
