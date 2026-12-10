import { Ionicons } from '@expo/vector-icons'
import { Redirect, router } from 'expo-router'
import { useState } from 'react'
import { Pressable, View } from 'react-native'
import { Button, Card, ErrorText, Input, Text } from '@/components/ui'
import { useAdvanceRotation } from '@/features/plans/hooks'
import { Screen } from '@/components/layout/Screen'
import { celebrate } from '@/lib/celebrate'
import { errorMessage } from '@/lib/errors'
import { colors, radius, space } from '@/theme'
import { estimateCalories, formatDuration } from '../calories'
import { FeelPicker } from '../components/FeelPicker'
import { PhotoStep } from '../components/PhotoStep'
import { useElapsedSeconds } from '../components/SessionTimer'
import { WorkoutSummary } from '../components/WorkoutSummary'
import { useExerciseHistories, useLogWorkout } from '../hooks'
import { fmtNum, sessionRecords } from '../session/math'
import { session, sessionTotals, useWorkoutSession, type WorkoutSession } from '../session/store'
import type { Feel } from '../types'
import { useUnits } from '../units'

/** Summary + live photo + caption → one atomic post to the squad feed. */
export function WorkoutFinishScreen() {
  const s = useWorkoutSession()
  if (!s) return <Redirect href="/workout" />
  return <Finish s={s} />
}

function Finish({ s }: { s: WorkoutSession }) {
  const units = useUnits()
  const log = useLogWorkout()
  const advanceRotation = useAdvanceRotation()
  const [photo, setPhoto] = useState<string | null>(null)
  const [caption, setCaption] = useState('')
  const [gym, setGym] = useState('')
  const [feel, setFeel] = useState<Feel | null>(null)
  const histories = useExerciseHistories(s.exercises.map((e) => e.exercise.id))
  const records = sessionRecords(s.exercises, histories.data, units.toKg)
  const seconds = useElapsedSeconds(s.startedAt, s.endedAt)
  const totals = sessionTotals(s, units.toKg)
  const kcal = estimateCalories(s.category, units.weightKg, seconds / 60)

  async function post() {
    if (!photo) return
    await log.mutateAsync({ session: s, photoUri: photo, caption, gymName: gym, toKg: units.toKg, toKm: units.toKm, feel })
    if (s.templateId) advanceRotation.mutate(s.templateId) // no-op unless it was the routine due in a rotation
    celebrate()
    session.discard()
    router.dismissTo('/')
  }

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(3) }}>
        <Pressable onPress={() => { session.resume(); router.back() }} hitSlop={10}><Ionicons name="chevron-back" size={26} color={colors.text} /></Pressable>
        <View style={{ flex: 1 }}>
          <Text variant="label" tone="accent">Workout complete</Text>
          <Text variant="title">{s.category}</Text>
        </View>
      </View>

      <WorkoutSummary
        stats={[
          { icon: 'time-outline', value: formatDuration(seconds), label: 'Duration' },
          { icon: 'flame-outline', value: `~${kcal}`, label: units.weightKg ? 'kcal (estimate)' : 'kcal (add weight in profile)' },
          { icon: 'layers-outline', value: String(totals.sets), label: `Sets · ${totals.exercises} exercises` },
          { icon: 'barbell-outline', value: Math.round(totals.volumeKg / units.toKg).toLocaleString(), label: `${units.weightUnit} volume` },
        ]}
      />

      {records.length > 0 && (
        <Card accent style={{ gap: space(3) }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(2) }}>
            <Ionicons name="trophy" size={18} color={colors.accent} />
            <Text variant="heading">{records.length === 1 ? 'New record' : `${records.length} new records`}</Text>
          </View>
          {records.map((r, i) => (
            <View key={`${r.name}-${i}`} style={{ flexDirection: 'row', alignItems: 'center', gap: space(3) }}>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text variant="bodyStrong" numberOfLines={1}>{r.name}</Text>
                <Text variant="caption" tone="muted" style={{ fontVariant: ['tabular-nums'] }}>
                  {r.weight} {units.weightUnit} × {r.reps} · was {fmtNum(Math.round(r.previousKg / units.toKg))} {units.weightUnit}
                </Text>
              </View>
              <View style={{ paddingHorizontal: space(2.5), paddingVertical: space(1), borderRadius: radius.pill, backgroundColor: colors.accent }}>
                <Text variant="captionStrong" tone="onAccent">e1RM {fmtNum(Math.round(r.e1rmKg / units.toKg))}</Text>
              </View>
            </View>
          ))}
        </Card>
      )}

      <Text variant="label" tone="muted">How did it feel?</Text>
      <FeelPicker value={feel} onChange={setFeel} />

      <Text variant="label" tone="muted">Proof photo</Text>
      <PhotoStep uri={photo} onChange={setPhoto} />

      <Input placeholder="How did it go? (optional)" value={caption} onChangeText={setCaption} maxLength={280} multiline />
      <Input placeholder="Gym / location (optional)" value={gym} onChangeText={setGym} maxLength={80} />

      <ErrorText error={log.error ? errorMessage(log.error) : null} />
      <Button title={photo ? 'Post to squad' : 'Take a photo to post'} disabled={!photo} loading={log.isPending} onPress={post} />
      {s.exercises.length > 0 && (
        <Button size="sm" variant="secondary" title="Save as template" icon={<Ionicons name="bookmark-outline" size={16} color={colors.text} />} onPress={() => router.push({ pathname: '/workout/templates/edit', params: { fromSession: '1' } })} />
      )}
      <Button variant="ghost" title="Keep training" onPress={() => { session.resume(); router.back() }} />
    </Screen>
  )
}
