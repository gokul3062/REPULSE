import { useKeepAwake } from 'expo-keep-awake'
import { Ionicons } from '@expo/vector-icons'
import { Redirect, router } from 'expo-router'
import { useState } from 'react'
import { Pressable, View } from 'react-native'
import { Button, Card, EmptyState, Input, Text } from '@/components/ui'
import { Screen } from '@/components/layout/Screen'
import { colors, space } from '@/theme'
import { estimateCalories } from '../calories'
import { ExerciseCard, type SupersetInfo } from '../components/ExerciseCard'
import { ExercisePicker } from '../components/ExercisePicker'
import { RestTimer } from '../components/RestTimer'
import { SessionTimer, useElapsedSeconds } from '../components/SessionTimer'
import { session, sessionTotals, useWorkoutSession, type SessionExercise, type WorkoutSession } from '../session/store'
import { WORKOUT_CATEGORIES } from '../types'
import { useUnits } from '../units'

/** Live logging screen (Hevy-style): running clock, exercises with sets, rest timer, running totals. */
export function WorkoutSessionScreen() {
  useKeepAwake()
  const s = useWorkoutSession()
  if (!s) return <Redirect href="/workout" />
  return <Live s={s} />
}

function Live({ s }: { s: WorkoutSession }) {
  const units = useUnits()
  const [picking, setPicking] = useState(false)
  const seconds = useElapsedSeconds(s.startedAt, s.endedAt)
  const cat = WORKOUT_CATEGORIES.find((c) => c.value === s.category)
  const totals = sessionTotals(s, units.toKg)
  const kcal = estimateCalories(s.category, units.weightKg, seconds / 60)
  const supersets = supersetInfo(s.exercises)

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Screen>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(3) }}>
          <Pressable onPress={() => router.back()} hitSlop={10}><Ionicons name="chevron-down" size={26} color={colors.text} /></Pressable>
          <View style={{ flex: 1 }}>
            <Text variant="label" tone="accent" numberOfLines={1}>{s.templateName ? `${s.templateName} · ${s.category}` : s.category}</Text>
            <SessionTimer startedAt={s.startedAt} endedAt={s.endedAt} />
          </View>
          <Button size="sm" title="Finish" onPress={() => { session.finish(); router.push('/workout/finish') }} />
        </View>

        <Card style={{ flexDirection: 'row', justifyContent: 'space-around', paddingVertical: space(3) }}>
          <Metric value={`~${kcal}`} label="kcal" />
          <Metric value={String(totals.sets)} label="sets" />
          <Metric value={`${Math.round(totals.volumeKg / units.toKg).toLocaleString()}`} label={`${units.weightUnit} volume`} />
        </Card>

        {!cat?.logsExercises && (
          <Card style={{ gap: space(2) }}>
            <Text variant="bodyStrong">Distance ({units.distanceUnit})</Text>
            <Input placeholder="e.g. 5.2" keyboardType="decimal-pad" value={s.distance} onChangeText={(v) => session.setDistance(v.replace(/[^0-9.]/g, ''))} />
            <Text variant="caption" tone="muted">Optional — exercises below are optional for {s.category.toLowerCase()} too.</Text>
          </Card>
        )}

        {s.exercises.length === 0 && cat?.logsExercises && (
          <EmptyState title="No exercises yet" hint="Add your first exercise and tick each set as you go. A rest timer starts automatically." />
        )}

        {s.exercises.map((e) => <ExerciseCard key={e.key} item={e} weightUnit={units.weightUnit} distanceUnit={units.distanceUnit} superset={supersets.get(e.key)} />)}

        <Button variant="secondary" title="+ Add exercise" onPress={() => setPicking(true)} />
        <Button variant="ghost" title="Discard workout" onPress={() => { session.discard(); router.replace('/workout') }} />
      </Screen>

      {s.restEndsAt && <RestTimer endsAt={s.restEndsAt} />}

      <ExercisePicker
        visible={picking}
        onClose={() => setPicking(false)}
        onPick={(ex) => {
          session.addExercise({ id: ex.id, name: ex.name, muscle_group: ex.muscle_group, tracking: ex.tracking })
          setPicking(false)
        }}
      />
    </View>
  )
}

function Metric({ value, label }: { value: string; label: string }) {
  return (
    <View style={{ alignItems: 'center' }}>
      <Text variant="heading" style={{ fontVariant: ['tabular-nums'] }}>{value}</Text>
      <Text variant="caption" tone="muted">{label}</Text>
    </View>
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
