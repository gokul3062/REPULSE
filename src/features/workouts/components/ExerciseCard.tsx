import { Ionicons } from '@expo/vector-icons'
import { useState } from 'react'
import { Pressable, TextInput, View } from 'react-native'
import Animated, { FadeInDown, LinearTransition } from 'react-native-reanimated'
import { Card, Text } from '@/components/ui'
import { haptics } from '@/lib/haptics'
import { colors, fonts, radius, space } from '@/theme'
import { session, type SessionExercise, type SessionSet } from '../session/store'
import { ExerciseInfoSheet, InfoButton } from './ExerciseInfoSheet'

const REST_SECONDS = 90

function Cell({ value, onChange, placeholder, done }: { value: string; onChange: (v: string) => void; placeholder: string; done: boolean }) {
  return (
    <TextInput
      value={value}
      onChangeText={(v) => onChange(v.replace(/[^0-9.]/g, ''))}
      placeholder={placeholder}
      placeholderTextColor={colors.faint}
      keyboardType="decimal-pad"
      maxLength={6}
      style={{ flex: 1, minWidth: 0, height: 40, borderRadius: radius.sm, textAlign: 'center', color: done ? colors.accentText : colors.text, backgroundColor: done ? 'transparent' : colors.surface2, fontSize: 16, fontFamily: fonts.semibold }}
    />
  )
}

export interface SupersetInfo {
  label: string // "A", "B" …
  /** True for the last exercise of the group: the rest timer starts after its set. */
  last: boolean
  next?: string
}

type Field = 'weight' | 'reps' | 'duration' | 'distance'

/** One exercise in the live session: sets table with tick-to-complete (starts the rest timer). */
export function ExerciseCard({ item, weightUnit, distanceUnit, superset }: { item: SessionExercise; weightUnit: string; distanceUnit: string; superset?: SupersetInfo }) {
  const [info, setInfo] = useState(false)
  const t = item.exercise.tracking
  const cols =
    t === 'weight_reps' ? [{ key: 'weight', label: weightUnit }, { key: 'reps', label: 'reps' }]
    : t === 'reps' ? [{ key: 'reps', label: 'reps' }]
    : t === 'duration' ? [{ key: 'duration', label: 'sec' }]
    : [{ key: 'distance', label: distanceUnit }, { key: 'duration', label: 'sec' }]

  return (
    <Animated.View entering={FadeInDown.springify()} layout={LinearTransition}>
      <Card style={[{ gap: space(3) }, superset && { borderLeftWidth: 3, borderLeftColor: colors.accent }]}>
        {superset && (
          <Text variant="label" tone="accent">Superset {superset.label}{superset.next ? ` · then ${superset.next}` : ' · rest after this one'}</Text>
        )}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(2) }}>
          <Text variant="heading" style={{ flex: 1 }}>{item.exercise.name}</Text>
          <InfoButton label={item.exercise.name} onPress={() => setInfo(true)} />
          <Pressable onPress={() => session.removeExercise(item.key)} hitSlop={10}><Ionicons name="trash-outline" size={18} color={colors.faint} /></Pressable>
        </View>
        <View style={{ flexDirection: 'row', gap: space(2), paddingHorizontal: space(1) }}>
          <Text variant="label" tone="muted" style={{ width: 28 }}>Set</Text>
          {cols.map((c) => <Text key={c.key} variant="label" tone="muted" style={{ flex: 1, textAlign: 'center' }}>{c.label}</Text>)}
          <View style={{ width: 40 }} />
        </View>
        {item.sets.map((s, i) => (
          <Animated.View key={s.key} entering={FadeInDown} layout={LinearTransition} style={{ flexDirection: 'row', alignItems: 'center', gap: space(2), padding: space(1), borderRadius: radius.sm, backgroundColor: s.done ? colors.accent : 'transparent' }}>
            <Pressable onLongPress={() => session.removeSet(item.key, s.key)} style={{ width: 28, alignItems: 'center' }}>
              <Text variant="bodyStrong" tone={s.done ? 'onAccent' : 'muted'}>{i + 1}</Text>
            </Pressable>
            {cols.map((c) => (
              <Cell key={c.key} done={s.done} value={s[c.key as Field]} placeholder={s.target?.[c.key as Exclude<Field, 'distance'>] ?? '–'} onChange={(v) => session.updateSet(item.key, s.key, { [c.key]: v })} />
            ))}
            <Pressable
              accessibilityLabel={s.done ? 'Mark set not done' : 'Complete set'}
              onPress={() => {
                haptics.tap()
                session.updateSet(item.key, s.key, s.done ? { done: false } : { done: true, ...fillFromTarget(s) })
                if (!s.done && (!superset || superset.last)) session.startRest(item.restSec ?? REST_SECONDS)
              }}
              style={{ width: 40, height: 40, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center', backgroundColor: s.done ? colors.accentText : colors.surface3 }}
            >
              <Ionicons name="checkmark" size={20} color={s.done ? colors.accent : colors.muted} />
            </Pressable>
          </Animated.View>
        ))}
        <Pressable onPress={() => session.addSet(item.key)} style={{ paddingVertical: space(2.5), borderRadius: radius.sm, alignItems: 'center', backgroundColor: colors.surface2 }}>
          <Text variant="captionStrong">+ Add set</Text>
        </Pressable>
      </Card>
      <ExerciseInfoSheet exerciseId={info ? item.exercise.id : null} onClose={() => setInfo(false)} />
    </Animated.View>
  )
}

/** Ticking a set with empty cells accepts the template target shown as the placeholder. */
function fillFromTarget(s: SessionSet): Partial<SessionSet> {
  if (!s.target) return {}
  return {
    reps: s.reps || s.target.reps || '',
    weight: s.weight || s.target.weight || '',
    duration: s.duration || s.target.duration || '',
  }
}
