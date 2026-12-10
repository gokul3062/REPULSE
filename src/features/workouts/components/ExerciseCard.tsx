import { Ionicons } from '@expo/vector-icons'
import { useState } from 'react'
import { Pressable, View, type LayoutChangeEvent } from 'react-native'
import Animated, { FadeInDown, LinearTransition } from 'react-native-reanimated'
import { Card, Skeleton, Text } from '@/components/ui'
import { haptics } from '@/lib/haptics'
import { colors, radius, space } from '@/theme'
import { effective, fmtNum, lastLine, plateMath, secondsSince, verdicts } from '../session/math'
import { session, type SessionExercise, type SessionSet } from '../session/store'
import type { ExerciseHistory } from '../types'
import { ExerciseInfoSheet, InfoButton } from './ExerciseInfoSheet'
import { SetRow, type SetUnits } from './SetRow'

const REST_SECONDS = 90

export interface SupersetInfo {
  label: string // "A", "B" …
  /** True for the last exercise of the group: the rest timer starts after its set. */
  last: boolean
  next?: string
}

interface Props {
  item: SessionExercise
  units: SetUnits
  superset?: SupersetInfo
  /** Undefined while loading; an empty history once loaded for a first-timer. */
  history: ExerciseHistory | undefined
  historyLoading?: boolean
  equipment?: string
  compact: boolean
  onLayout?: (e: LayoutChangeEvent) => void
}

/** One exercise in the live session: last time, plate math, set rows with steppers, PR checks, rest on tick. */
export function ExerciseCard({ item, units, superset, history, historyLoading, equipment, compact, onLayout }: Props) {
  const [info, setInfo] = useState(false)
  const v = verdicts(item, history, units.toKg)
  const last = lastLine(history, units.toKg, units.metric ? 1 : 1.60934)
  const doneCount = item.sets.filter((s) => s.done).length
  const nextIndex = item.sets.findIndex((s) => !s.done)
  const plates =
    equipment === 'barbell' && item.exercise.tracking === 'weight_reps' && nextIndex >= 0
      ? plateMath(Number(effective(item.sets[nextIndex], nextIndex, 'weight', history, units.toKg)), units.metric)
      : null

  function toggle(s: SessionSet, i: number) {
    if (s.done) {
      haptics.tap()
      session.updateSet(item.key, s.key, { done: false })
      return
    }
    const timed = s.timerStartedAt ? secondsSince(s.timerStartedAt) : null
    session.updateSet(item.key, s.key, {
      done: true,
      timerStartedAt: null,
      weight: effective(s, i, 'weight', history, units.toKg),
      reps: effective(s, i, 'reps', history, units.toKg),
      duration: timed ?? effective(s, i, 'duration', history, units.toKg),
    })
    if (v[i]?.wouldBeat) haptics.success()
    else haptics.tap()
    if (!superset || superset.last) session.startRest(s.warmup ? Math.min(60, item.restSec ?? REST_SECONDS) : (item.restSec ?? REST_SECONDS))
  }

  return (
    <Animated.View entering={FadeInDown.springify()} layout={LinearTransition} onLayout={onLayout}>
      <Card style={[{ gap: space(3), paddingHorizontal: compact ? space(3) : space(4) }, superset && { borderLeftWidth: 3, borderLeftColor: colors.accent }]}>
        {superset && (
          <Text variant="label" tone="accent">Superset {superset.label}{superset.next ? ` · then ${superset.next}` : ' · rest after this one'}</Text>
        )}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(2) }}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text variant="heading" numberOfLines={2}>{item.exercise.name}</Text>
            <Text variant="caption" tone="muted">{doneCount}/{item.sets.length} sets{history?.best_e1rm_kg ? ` · Best e1RM ${fmtNum(Math.round(history.best_e1rm_kg / units.toKg))} ${units.weightUnit}` : ''}</Text>
          </View>
          <InfoButton label={item.exercise.name} onPress={() => setInfo(true)} />
          <Pressable accessibilityLabel={`Remove ${item.exercise.name}`} onPress={() => session.removeExercise(item.key)} hitSlop={10} style={{ padding: space(1) }}>
            <Ionicons name="trash-outline" size={18} color={colors.faint} />
          </Pressable>
        </View>

        {historyLoading && !history ? (
          <Skeleton width="70%" height={14} />
        ) : last ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(2) }}>
            <Ionicons name="time-outline" size={14} color={colors.muted} />
            <Text variant="caption" tone="muted" numberOfLines={2} style={{ flex: 1, fontVariant: ['tabular-nums'] }}>{last}</Text>
          </View>
        ) : history ? (
          <Text variant="caption" tone="faint">First time logging this one. Set your baseline.</Text>
        ) : null}

        {plates && (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(2), paddingVertical: space(1.5), paddingHorizontal: space(2.5), borderRadius: radius.sm, backgroundColor: colors.bgElevated }}>
            <Ionicons name="barbell-outline" size={14} color={colors.accent} />
            <Text variant="caption" numberOfLines={2} style={{ flex: 1 }}>{plates}</Text>
          </View>
        )}

        <View style={{ gap: space(3) }}>
          {item.sets.map((s, i) => (
            <SetRow key={s.key} item={item} set={s} index={i} history={history} verdict={v[i]} units={units} compact={compact} onToggle={() => toggle(s, i)} />
          ))}
        </View>

        <Pressable
          accessibilityRole="button"
          onPress={() => {
            haptics.tap()
            session.addSet(item.key)
          }}
          style={({ pressed }) => ({ minHeight: 44, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center', backgroundColor: pressed ? colors.surface3 : colors.surface2 })}
        >
          <Text variant="captionStrong">+ Add set</Text>
        </Pressable>
      </Card>
      <ExerciseInfoSheet exerciseId={info ? item.exercise.id : null} onClose={() => setInfo(false)} />
    </Animated.View>
  )
}
