import { Ionicons } from '@expo/vector-icons'
import { useState } from 'react'
import { Pressable, TextInput, View } from 'react-native'
import Animated, { FadeIn, FadeInDown, LinearTransition, ZoomIn } from 'react-native-reanimated'
import { Text } from '@/components/ui'
import { haptics } from '@/lib/haptics'
import { useNow } from '@/lib/useNow'
import { colors, fonts, radius, space } from '@/theme'
import { formatDuration } from '../calories'
import { fmtNum, placeholderFor, RIR_OPTIONS, secondsSince, weightStep, type Field, type SetVerdict } from '../session/math'
import { session, type SessionExercise, type SessionSet } from '../session/store'
import type { ExerciseHistory } from '../types'
import { Stepper } from './Stepper'

export interface SetUnits {
  metric: boolean
  toKg: number
  weightUnit: string
  distanceUnit: string
}

interface Props {
  item: SessionExercise
  set: SessionSet
  index: number
  history: ExerciseHistory | undefined
  verdict: SetVerdict | undefined
  units: SetUnits
  compact: boolean
  onToggle: () => void
}

/** One set: steppers (weight / reps), timer for timed sets, warm-up + RIR, tick. Completed sets collapse to a summary line. */
export function SetRow({ item, set, index, history, verdict, units, compact, onToggle }: Props) {
  const t = item.exercise.tracking
  const ph = (f: Field) => placeholderFor(set, index, f, history, units.toKg)
  const patch = (p: Partial<SessionSet>) => session.updateSet(item.key, set.key, p)
  const workingNo = item.sets.slice(0, index + 1).filter((x) => !x.warmup).length

  const badge = (
    <Pressable
      accessibilityLabel={set.warmup ? `Warm-up set. Long press to remove` : `Set ${workingNo}. Long press to remove`}
      onLongPress={() => {
        haptics.tap()
        session.removeSet(item.key, set.key)
      }}
      style={{ width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: set.warmup ? 'rgba(255, 196, 77, 0.16)' : set.done ? colors.accentDim : colors.surface2 }}
    >
      <Text variant="captionStrong" style={{ color: set.warmup ? '#FFC44D' : set.done ? colors.accent : colors.muted }}>{set.warmup ? 'W' : workingNo}</Text>
    </Pressable>
  )

  const tick = (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={set.done ? 'Mark set not done' : 'Complete set'}
      onPress={onToggle}
      style={({ pressed }) => ({ width: 44, height: 44, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center', backgroundColor: set.done ? colors.accent : pressed ? colors.surface3 : colors.surface2, borderWidth: set.done ? 0 : 1, borderColor: colors.border })}
    >
      <Ionicons name="checkmark" size={22} color={set.done ? colors.accentText : colors.muted} />
    </Pressable>
  )

  if (set.done) {
    return (
      <Animated.View entering={FadeIn} layout={LinearTransition} style={{ gap: space(1.5) }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(2) }}>
          {badge}
          <Pressable onPress={onToggle} accessibilityLabel="Edit set" style={{ flex: 1, minWidth: 0 }}>
            <Text variant="bodyStrong" numberOfLines={1} style={{ fontVariant: ['tabular-nums'] }}>{summary(set, t, units)}</Text>
          </Pressable>
          {tick}
        </View>
        {verdict?.record && (
          <Animated.View entering={ZoomIn.springify().damping(14)} style={{ alignSelf: 'flex-start', marginLeft: 28 + space(2), flexDirection: 'row', alignItems: 'center', gap: space(1.5), paddingHorizontal: space(2.5), paddingVertical: space(1), borderRadius: radius.pill, backgroundColor: colors.accent }}>
            <Ionicons name="trophy" size={13} color={colors.accentText} />
            <Text variant="captionStrong" tone="onAccent">Record! · Best e1RM {verdict.e1rmKg != null ? `${fmtNum(Math.round(verdict.e1rmKg / units.toKg))} ${units.weightUnit}` : ''}</Text>
          </Animated.View>
        )}
      </Animated.View>
    )
  }

  return (
    <Animated.View entering={FadeInDown} layout={LinearTransition} style={{ gap: space(2) }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(compact ? 1.5 : 2) }}>
        {badge}
        {t === 'weight_reps' && (
          <>
            <View style={{ flex: 1.2, minWidth: 0 }}>
              <Stepper compact={compact} label={units.weightUnit} value={set.weight} placeholder={ph('weight')} step={weightStep(units.metric)} onChange={(v) => patch({ weight: v })} />
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Stepper compact={compact} label="reps" decimals={false} value={set.reps} placeholder={ph('reps')} step={1} onChange={(v) => patch({ reps: v })} />
            </View>
          </>
        )}
        {t === 'reps' && <Stepper compact={compact} label="reps" decimals={false} value={set.reps} placeholder={ph('reps')} step={1} onChange={(v) => patch({ reps: v })} />}
        {t === 'distance_duration' && <Cell label={units.distanceUnit} value={set.distance} placeholder={ph('distance')} onChange={(v) => patch({ distance: v })} />}
        {(t === 'duration' || t === 'distance_duration') && (
          <>
            {set.timerStartedAt ? <RunningTimer startedAt={set.timerStartedAt} /> : <Cell label="seconds" value={set.duration} placeholder={ph('duration')} onChange={(v) => patch({ duration: v })} />}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={set.timerStartedAt ? 'Stop timer' : 'Start timer'}
              onPress={() => {
                haptics.tap()
                if (set.timerStartedAt) patch({ timerStartedAt: null, duration: secondsSince(set.timerStartedAt) })
                else patch({ timerStartedAt: Date.now() })
              }}
              style={{ width: 44, height: 44, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center', backgroundColor: set.timerStartedAt ? colors.dangerDim : colors.accentDim }}
            >
              <Ionicons name={set.timerStartedAt ? 'stop' : 'play'} size={18} color={set.timerStartedAt ? colors.danger : colors.accent} />
            </Pressable>
          </>
        )}
        {tick}
      </View>

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space(2), paddingLeft: 28 + space(compact ? 1.5 : 2) }}>
        <Pill label="Warm-up" active={!!set.warmup} onPress={() => patch({ warmup: !set.warmup })} />
        {(t === 'weight_reps' || t === 'reps') && <RirPicker value={set.rir ?? ''} onChange={(rir) => patch({ rir })} />}
        {verdict?.wouldBeat && (
          <Animated.View entering={FadeIn} style={{ flexDirection: 'row', alignItems: 'center', gap: space(1) }}>
            <Ionicons name="trending-up" size={14} color={colors.accent} />
            <Text variant="captionStrong" tone="accent">Beats your best e1RM</Text>
          </Animated.View>
        )}
      </View>
    </Animated.View>
  )
}

function summary(set: SessionSet, t: SessionExercise['exercise']['tracking'], u: SetUnits) {
  const parts: string[] = []
  if (t === 'weight_reps') parts.push(`${set.weight || '0'} ${u.weightUnit} × ${set.reps || '0'}`)
  if (t === 'reps') parts.push(`${set.reps || '0'} reps`)
  if (t === 'distance_duration' && set.distance) parts.push(`${set.distance} ${u.distanceUnit}`)
  if ((t === 'duration' || t === 'distance_duration') && set.duration) parts.push(formatDuration(Number(set.duration)))
  if (set.rir) parts.push(`RIR ${set.rir}`)
  return parts.join(' · ') || 'Done'
}

function Cell({ value, placeholder, onChange, label }: { value: string; placeholder: string; onChange: (v: string) => void; label: string }) {
  return (
    <TextInput
      accessibilityLabel={label}
      value={value}
      onChangeText={(v) => onChange(v.replace(',', '.').replace(/[^0-9.]/g, ''))}
      placeholder={placeholder ? `${placeholder} ${label === 'seconds' ? 's' : label}` : label}
      placeholderTextColor={colors.muted}
      keyboardType="decimal-pad"
      selectTextOnFocus
      maxLength={7}
      style={{ flex: 1, minWidth: 0, height: 44, borderRadius: radius.sm, textAlign: 'center', color: colors.text, backgroundColor: colors.surface2, fontSize: 16, fontFamily: fonts.semibold }}
    />
  )
}

function RunningTimer({ startedAt }: { startedAt: number }) {
  const secs = Math.max(0, Math.floor((useNow() - startedAt) / 1000))
  return (
    <View style={{ flex: 1, minWidth: 0, height: 44, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.accentDim, borderWidth: 1, borderColor: colors.accent }}>
      <Text variant="heading" tone="accent" style={{ fontVariant: ['tabular-nums'] }}>{formatDuration(secs)}</Text>
    </View>
  )
}

function Pill({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityState={{ checked: active }}
      onPress={() => {
        haptics.tap()
        onPress()
      }}
      hitSlop={6}
      style={{ height: 28, paddingHorizontal: space(2.5), borderRadius: radius.pill, justifyContent: 'center', borderWidth: 1, borderColor: active ? '#FFC44D' : colors.border, backgroundColor: active ? 'rgba(255, 196, 77, 0.16)' : 'transparent' }}
    >
      <Text variant="caption" style={{ color: active ? '#FFC44D' : colors.muted }}>{label}</Text>
    </Pressable>
  )
}

/** Compact reps-in-reserve picker: a pill that opens 0–5 + skip inline. */
function RirPicker({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const [open, setOpen] = useState(false)
  if (!open) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={value ? `Reps in reserve ${value}. Change` : 'Add reps in reserve'}
        onPress={() => setOpen(true)}
        hitSlop={6}
        style={{ height: 28, paddingHorizontal: space(2.5), borderRadius: radius.pill, justifyContent: 'center', borderWidth: 1, borderColor: value ? colors.accent : colors.border, backgroundColor: value ? colors.accentDim : 'transparent' }}
      >
        <Text variant="caption" tone={value ? 'accent' : 'muted'}>{value ? `RIR ${value}` : 'RIR'}</Text>
      </Pressable>
    )
  }
  const choose = (v: string) => {
    haptics.tap()
    onChange(v)
    setOpen(false)
  }
  return (
    <Animated.View entering={FadeIn.duration(150)} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
      {RIR_OPTIONS.map((o) => (
        <Pressable key={o} accessibilityLabel={`${o} reps in reserve`} onPress={() => choose(o)} style={{ width: 26, height: 28, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: value === o ? colors.accent : colors.surface2 }}>
          <Text variant="captionStrong" tone={value === o ? 'onAccent' : 'default'}>{o}</Text>
        </Pressable>
      ))}
      <Pressable accessibilityLabel="Skip reps in reserve" onPress={() => choose('')} style={{ height: 28, paddingHorizontal: space(2), borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: !value ? colors.surface3 : colors.surface2 }}>
        <Text variant="caption" tone="muted">skip</Text>
      </Pressable>
    </Animated.View>
  )
}
