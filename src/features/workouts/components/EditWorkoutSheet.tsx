import { Ionicons } from '@expo/vector-icons'
import { useState } from 'react'
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, TextInput, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { Button, Chip, ErrorText, Input, Text } from '@/components/ui'
import { errorMessage } from '@/lib/errors'
import { colors, fonts, MAX_WIDTH, radius, space } from '@/theme'
import { useUpdateWorkout } from '../hooks'
import { fmtNum, fromKg } from '../session/math'
import { WORKOUT_CATEGORIES, type Feel, type WorkoutDetail, type WorkoutEdit } from '../types'
import { FeelPicker } from './FeelPicker'

type SetDraft = { weight: string; reps: string }

/**
 * Edit my own workout (server allows 7 days): duration, caption, type, rating, and each set's weight / reps.
 * The workout day is fixed – it's what streaks and leaderboards count.
 */
export function EditWorkoutSheet({ workout, visible, onClose, toKg, weightUnit }: { workout: WorkoutDetail; visible: boolean; onClose: () => void; toKg: number; weightUnit: string }) {
  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      {visible && <Form workout={workout} onClose={onClose} toKg={toKg} weightUnit={weightUnit} />}
    </Modal>
  )
}

function Form({ workout, onClose, toKg, weightUnit }: { workout: WorkoutDetail; onClose: () => void; toKg: number; weightUnit: string }) {
  const update = useUpdateWorkout(workout.id)
  const [minutes, setMinutes] = useState(String(workout.duration_min ?? ''))
  const [caption, setCaption] = useState(workout.caption ?? '')
  const [category, setCategory] = useState(workout.category ?? 'Other')
  const [feel, setFeel] = useState<Feel | null>(workout.feel)
  const initial = Object.fromEntries(
    workout.exercises.flatMap((e) => e.sets.map((s) => [s.id, { weight: s.weight_kg ? fmtNum(fromKg(s.weight_kg, toKg)) : '', reps: s.reps != null ? String(s.reps) : '' }])),
  ) as Record<string, SetDraft>
  const [sets, setSets] = useState(initial)
  const mins = Number(minutes)
  const invalid = !minutes || !Number.isFinite(mins) || mins < 1 || mins > 600

  async function save() {
    const changed: NonNullable<WorkoutEdit['sets']> = []
    for (const [id, d] of Object.entries(sets)) {
      const before = initial[id]
      if (d.weight === before.weight && d.reps === before.reps) continue
      changed.push({ id, weight_kg: d.weight ? Math.round(Number(d.weight) * toKg * 100) / 100 : null, reps: d.reps ? Number(d.reps) : null })
    }
    await update.mutateAsync({ duration_min: Math.round(mins), caption: caption.trim(), category, feel, sets: changed })
    onClose()
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={{ width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: space(4) }}>
          <Text variant="title">Edit workout</Text>
          <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} hitSlop={10}>
            <Ionicons name="close" size={26} color={colors.text} />
          </Pressable>
        </View>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: space(4), paddingBottom: space(16) }}>
          <View style={{ width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center', gap: space(4) }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(2), padding: space(3), borderRadius: radius.md, backgroundColor: colors.surface }}>
              <Ionicons name="lock-closed-outline" size={16} color={colors.muted} />
              <Text variant="caption" tone="muted" style={{ flex: 1 }}>The workout day stays {workout.local_date}. You can edit for 7 days after logging.</Text>
            </View>

            <Input label="Duration (minutes)" value={minutes} onChangeText={(v) => setMinutes(v.replace(/[^0-9]/g, ''))} keyboardType="number-pad" maxLength={3} />
            <Input label="Caption" value={caption} onChangeText={setCaption} maxLength={280} multiline placeholder="How did it go?" />

            <View style={{ gap: space(2) }}>
              <Text variant="label" tone="muted">Type</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space(2) }}>
                {WORKOUT_CATEGORIES.map((c) => <Chip key={c.value} label={c.value} selected={category === c.value} onPress={() => setCategory(c.value)} />)}
              </View>
            </View>

            <View style={{ gap: space(2) }}>
              <Text variant="label" tone="muted">How did it feel?</Text>
              <FeelPicker value={feel} onChange={setFeel} />
            </View>

            {workout.exercises.map((e) => {
              const weighted = e.sets.some((s) => s.weight_kg != null || s.reps != null)
              if (!weighted) return null
              return (
                <View key={e.id} style={{ gap: space(2) }}>
                  <Text variant="bodyStrong">{e.name}</Text>
                  {e.sets.map((s) => (
                    <View key={s.id} style={{ flexDirection: 'row', alignItems: 'center', gap: space(2) }}>
                      <Text variant="captionStrong" tone={s.is_warmup ? 'default' : 'muted'} style={{ width: 28, color: s.is_warmup ? colors.warning : undefined }}>{s.is_warmup ? 'W' : s.set_number}</Text>
                      <Field value={sets[s.id]?.weight ?? ''} suffix={weightUnit} label={`Set ${s.set_number} weight`} onChange={(v) => setSets((d) => ({ ...d, [s.id]: { ...d[s.id], weight: v } }))} />
                      <Text tone="faint">×</Text>
                      <Field value={sets[s.id]?.reps ?? ''} suffix="reps" integer label={`Set ${s.set_number} reps`} onChange={(v) => setSets((d) => ({ ...d, [s.id]: { ...d[s.id], reps: v } }))} />
                    </View>
                  ))}
                </View>
              )
            })}

            <ErrorText error={update.error ? errorMessage(update.error) : invalid ? 'Duration must be 1–600 minutes.' : null} />
            <Button title="Save changes" disabled={invalid} loading={update.isPending} onPress={save} />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  )
}

function Field({ value, onChange, suffix, label, integer }: { value: string; onChange: (v: string) => void; suffix: string; label: string; integer?: boolean }) {
  return (
    <View style={{ flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', height: 44, borderRadius: radius.sm, backgroundColor: colors.surface2, paddingHorizontal: space(3) }}>
      <TextInput
        accessibilityLabel={label}
        value={value}
        onChangeText={(v) => onChange(integer ? v.replace(/[^0-9]/g, '') : v.replace(',', '.').replace(/[^0-9.]/g, ''))}
        keyboardType={integer ? 'number-pad' : 'decimal-pad'}
        selectTextOnFocus
        maxLength={6}
        style={{ flex: 1, minWidth: 0, height: 44, padding: 0, color: colors.text, fontSize: 16, fontFamily: fonts.semibold }}
      />
      <Text variant="caption" tone="faint">{suffix}</Text>
    </View>
  )
}
