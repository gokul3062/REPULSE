import { Ionicons } from '@expo/vector-icons'
import { useState } from 'react'
import { Pressable, View } from 'react-native'
import Animated, { FadeInDown } from 'react-native-reanimated'
import { LineChart } from '@/components/charts'
import { Button, Card, EmptyState, ErrorText, Input, Segmented, Text } from '@/components/ui'
import { Lottie } from '@/components/motion/Lottie'
import { useProfile } from '@/features/profile/hooks'
import { useUnits } from '@/features/workouts/units'
import { errorMessage } from '@/lib/errors'
import { colors, space } from '@/theme'
import { addDays, bmi, bmiCategory, fmtShort, parseDate, relativeDay, weightTrendTone } from '../calc'
import { useBodyMetrics, useGoalWeight, useSetGoalWeight } from '../hooks'
import type { BodyMetric } from '../types'
import { CardSkeleton, fmt1, parseDecimal, SectionHeader } from './bits'
import { Measurements } from './Measurements'
import { draftFrom, emptyDraft, WeightForm, type WeightDraft } from './WeightForm'

type Range = '30' | '90' | '365'
const RANGES: { value: Range; label: string }[] = [
  { value: '30', label: '30 days' },
  { value: '90', label: '90 days' },
  { value: '365', label: '1 year' },
]

export function BodyTab({ today }: { today: string }) {
  const units = useUnits()
  const { data: entries = [], isLoading, error } = useBodyMetrics()
  const [draft, setDraft] = useState<WeightDraft>(() => emptyDraft(today))

  if (isLoading) {
    return (
      <View style={{ gap: space(4) }}>
        <CardSkeleton height={160} />
        <CardSkeleton height={220} />
      </View>
    )
  }

  return (
    <View style={{ gap: space(4) }}>
      <ErrorText error={error ? errorMessage(error) : null} />
      {entries.length === 0 ? (
        <Card style={{ borderStyle: 'dashed' }}>
          <Lottie name="empty" width={200} height={90} style={{ alignSelf: 'center' }} />
          <EmptyState title="Start your weight log" hint="One entry a week is plenty. Your trend line, goal line and calorie estimates all build from here." />
        </Card>
      ) : (
        <Animated.View entering={FadeInDown.duration(350)}>
          <WeightTrend entries={entries} today={today} />
        </Animated.View>
      )}
      <WeightForm draft={draft} onDraft={setDraft} entries={entries} today={today} onDone={() => setDraft(emptyDraft(today))} />
      <HealthMath />
      {entries.length > 0 && (
        <View style={{ gap: space(2) }}>
          <SectionHeader title="History" caption="Tap an entry to edit it" />
          <Card style={{ paddingVertical: space(1) }}>
            {entries.slice(0, 30).map((e, i) => {
              const prev = entries[i + 1]
              const diff = prev ? (e.weight_kg - prev.weight_kg) / units.toKg : null
              return (
                <Pressable
                  key={e.id}
                  onPress={() => setDraft(draftFrom(e, units.toKg))}
                  style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: space(3), borderTopWidth: i ? 1 : 0, borderTopColor: colors.border, gap: space(3) }}
                >
                  <View style={{ flex: 1 }}>
                    <Text variant="bodyStrong">{relativeDay(e.measured_on, today)}</Text>
                    {(e.note || e.body_fat_pct != null) && (
                      <Text variant="caption" tone="muted" numberOfLines={1}>
                        {[e.body_fat_pct != null ? `${e.body_fat_pct}% fat` : null, e.note].filter(Boolean).join(' · ')}
                      </Text>
                    )}
                  </View>
                  {diff != null && Math.abs(diff) >= 0.05 && <Text variant="caption" tone="muted">{diff > 0 ? '+' : '−'}{fmt1(Math.abs(diff))}</Text>}
                  <Text variant="bodyStrong">
                    {fmt1(e.weight_kg / units.toKg)} {units.weightUnit}
                  </Text>
                  <Ionicons name="create-outline" size={16} color={colors.faint} />
                </Pressable>
              )
            })}
          </Card>
        </View>
      )}
      <Measurements entries={entries} today={today} />
    </View>
  )
}

function WeightTrend({ entries, today }: { entries: BodyMetric[]; today: string }) {
  const units = useUnits()
  const { data: profile } = useProfile()
  const { data: goal = null } = useGoalWeight()
  const [range, setRange] = useState<Range>('90')
  const start = addDays(today, -Number(range))
  const inRange = entries.filter((e) => e.measured_on >= start)
  const latest = entries[0]
  const first = inRange[inRange.length - 1]
  const delta = first && first.id !== latest.id ? latest.weight_kg - first.weight_kg : null
  const tone = delta != null ? weightTrendTone(delta, latest.weight_kg, goal, profile?.fitness_goal ?? null) : 'neutral'
  const toneColor = tone === 'good' ? colors.success : tone === 'bad' ? colors.danger : colors.muted
  const points = inRange.map((e) => ({ x: parseDate(e.measured_on).getTime(), y: e.weight_kg / units.toKg }))

  return (
    <Card style={{ gap: space(3) }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' }}>
        <View>
          <Text variant="label" tone="accent">Body weight</Text>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: space(1.5) }}>
            <Text variant="display">{fmt1(latest.weight_kg / units.toKg)}</Text>
            <Text variant="heading" tone="muted">{units.weightUnit}</Text>
          </View>
          <Text variant="caption" tone="muted">{relativeDay(latest.measured_on, today)}</Text>
        </View>
        {delta != null && (
          <View style={{ alignItems: 'flex-end' }}>
            <Text variant="heading" style={{ color: toneColor }}>
              {delta > 0 ? '+' : delta < 0 ? '−' : '±'}
              {fmt1(Math.abs(delta) / units.toKg)} {units.weightUnit}
            </Text>
            <Text variant="caption" tone="faint">since {fmtShort(first.measured_on)}</Text>
          </View>
        )}
      </View>
      <Segmented value={range} onChange={setRange} options={RANGES} />
      {points.length >= 2 ? (
        <LineChart
          key={range}
          points={points}
          height={170}
          xDomain={[parseDate(start).getTime(), parseDate(today).getTime()]}
          goal={goal != null ? goal / units.toKg : null}
          goalLabel={goal != null ? `Goal ${fmt1(goal / units.toKg)}` : undefined}
          formatY={(v) => fmt1(v)}
          startLabel={fmtShort(start)}
          endLabel="Today"
        />
      ) : (
        <Text tone="muted">Log at least two entries in this range to draw your trend.</Text>
      )}
      <GoalWeight />
    </Card>
  )
}

function GoalWeight() {
  const units = useUnits()
  const { data: goal = null } = useGoalWeight()
  const set = useSetGoalWeight()
  const [editing, setEditing] = useState(false)
  const [value, setValue] = useState('')
  const [error, setError] = useState<string | null>(null)

  if (!editing) {
    return (
      <Pressable
        onPress={() => {
          setValue(goal != null ? fmt1(goal / units.toKg).replace(/,/g, '') : '')
          setEditing(true)
        }}
        style={{ flexDirection: 'row', alignItems: 'center', gap: space(2) }}
      >
        <Ionicons name="flag-outline" size={16} color={colors.accent} />
        <Text variant="captionStrong" tone="accent">{goal != null ? `Goal weight: ${fmt1(goal / units.toKg)} ${units.weightUnit} · change` : 'Set a goal weight'}</Text>
      </Pressable>
    )
  }
  const save = (kg: number | null) =>
    set.mutate(kg, { onSuccess: () => setEditing(false), onError: (e) => setError(errorMessage(e)) })
  return (
    <View style={{ gap: space(2) }}>
      <View style={{ flexDirection: 'row', gap: space(2), alignItems: 'flex-end' }}>
        <View style={{ flex: 1 }}>
          <Input label={`Goal weight (${units.weightUnit})`} keyboardType="decimal-pad" value={value} onChangeText={setValue} maxLength={6} />
        </View>
        <Button
          variant="secondary"
          title="Save"
          loading={set.isPending}
          onPress={() => {
            const v = parseDecimal(value)
            const kg = Math.round(v * units.toKg * 10) / 10
            if (!Number.isFinite(v) || kg < 20 || kg > 400) return setError('Enter a realistic goal weight.')
            save(kg)
          }}
        />
      </View>
      <View style={{ flexDirection: 'row', gap: space(2) }}>
        {goal != null && <Button size="sm" variant="ghost" title="Clear goal" onPress={() => save(null)} />}
        <Button size="sm" variant="ghost" title="Cancel" onPress={() => setEditing(false)} />
      </View>
      <ErrorText error={error} />
    </View>
  )
}

/** BMI from profile height + weight. (BMR needs sex, which REPULSE profiles don’t store, so it’s not shown.) */
function HealthMath() {
  const { data: profile } = useProfile()
  const value = bmi(profile?.weight_kg ?? null, profile?.height_cm ?? null)
  return (
    <Card style={{ gap: space(2) }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(2) }}>
        <Ionicons name="calculator-outline" size={18} color={colors.accent} />
        <Text variant="heading" style={{ flex: 1 }}>Health maths</Text>
      </View>
      {value ? (
        <>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: space(2) }}>
            <Text variant="number">{fmt1(value)}</Text>
            <Text variant="bodyStrong" tone="muted">BMI · {bmiCategory(value)}</Text>
          </View>
          <BmiBar value={value} />
          <Text variant="caption" tone="faint">BMI = weight (kg) ÷ height (m)². A rough population guide: it can’t tell muscle from fat.</Text>
        </>
      ) : (
        <Text tone="muted">Add your height in your profile and log a weight to see your BMI.</Text>
      )}
    </Card>
  )
}

function BmiBar({ value }: { value: number }) {
  const lo = 15
  const hi = 35
  const pos = Math.max(0, Math.min(1, (value - lo) / (hi - lo)))
  const seg = [
    { flex: 18.5 - lo, c: colors.ice },
    { flex: 25 - 18.5, c: colors.success },
    { flex: 30 - 25, c: colors.warning },
    { flex: hi - 30, c: colors.danger },
  ]
  return (
    <View style={{ height: 14, justifyContent: 'center' }}>
      <View style={{ flexDirection: 'row', height: 6, borderRadius: 3, overflow: 'hidden' }}>
        {seg.map((s) => (
          <View key={s.c} style={{ flex: s.flex, backgroundColor: s.c, opacity: 0.7 }} />
        ))}
      </View>
      <View style={{ position: 'absolute', left: `${pos * 100}%`, marginLeft: -7, width: 14, height: 14, borderRadius: 7, backgroundColor: colors.text, borderWidth: 3, borderColor: colors.surface }} />
    </View>
  )
}
