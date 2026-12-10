import { Ionicons } from '@expo/vector-icons'
import { router } from 'expo-router'
import { useState } from 'react'
import { Pressable, View } from 'react-native'
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated'
import { LineChart } from '@/components/charts'
import { Lottie } from '@/components/motion/Lottie'
import { Button, Card, EmptyState, ErrorText, Segmented, Skeleton, Text } from '@/components/ui'
import { useAuth } from '@/features/auth/AuthProvider'
import type { MuscleGroup } from '@/features/workouts/types'
import { useUnits } from '@/features/workouts/units'
import { errorMessage } from '@/lib/errors'
import { colors, radius, space } from '@/theme'
import { fmtShort, parseDate } from '../calc'
import { useE1rmTrend, usePersonalRecords } from '../hooks'
import type { PersonalRecord } from '../types'
import { fmt1, SectionHeader } from './bits'

const GROUPS: Record<MuscleGroup, string> = {
  chest: 'Chest',
  back: 'Back',
  shoulders: 'Shoulders',
  arms: 'Arms',
  legs: 'Legs',
  core: 'Core',
  full_body: 'Full body',
  cardio: 'Cardio',
}

/** Personal records grouped by muscle group, new PRs (last 7 days) highlighted; tap one for its e1RM trend. */
export function LiftsTab({ userId }: { userId?: string }) {
  const { user } = useAuth()
  const uid = userId ?? user?.id
  const mine = uid === user?.id
  const { data: records = [], isLoading, error } = usePersonalRecords(uid)
  const [open, setOpen] = useState<string | null>(null)
  const fresh = records.filter((r) => r.is_new)
  const groups = Object.keys(GROUPS).filter((g) => records.some((r) => r.muscle_group === g)) as MuscleGroup[]

  if (isLoading) {
    return (
      <View style={{ gap: space(3) }}>
        {[0, 1, 2].map((i) => (
          <Card key={i} style={{ gap: space(2) }}>
            <Skeleton width="50%" height={16} />
            <Skeleton height={40} />
          </Card>
        ))}
      </View>
    )
  }

  return (
    <View style={{ gap: space(4) }}>
      <ErrorText error={error ? errorMessage(error) : null} />
      {records.length === 0 && (
        <Card style={{ borderStyle: 'dashed' }}>
          <Lottie name="empty" width={200} height={90} style={{ alignSelf: 'center' }} />
          <EmptyState
            title={mine ? 'No records yet' : 'No records to show'}
            hint={mine ? 'Log weighted sets (weight × reps) in a workout. Your heaviest lift, estimated 1RM and best set land here automatically.' : 'Records are visible to squadmates once they log weighted sets.'}
            action={mine ? <Button title="Start a workout" onPress={() => router.navigate('/workout')} /> : undefined}
          />
        </Card>
      )}
      {fresh.length > 0 && (
        <Animated.View entering={FadeInDown.duration(400)}>
          <Card accent style={{ flexDirection: 'row', alignItems: 'center', gap: space(3) }}>
            <Lottie name="trophy" size={72} loop={false} />
            <View style={{ flex: 1, gap: 2 }}>
              <Text variant="label" tone="accent">New this week</Text>
              <Text variant="heading">
                {fresh.length} new {fresh.length === 1 ? 'PR' : 'PRs'}
              </Text>
              <Text variant="caption" tone="muted" numberOfLines={2}>{fresh.map((r) => r.exercise_name).join(' · ')}</Text>
            </View>
          </Card>
        </Animated.View>
      )}
      {groups.map((g) => (
        <View key={g} style={{ gap: space(2) }}>
          <SectionHeader title={GROUPS[g]} caption={`${records.filter((r) => r.muscle_group === g).length} exercises`} />
          {records
            .filter((r) => r.muscle_group === g)
            .map((r, i) => (
              <Animated.View key={r.exercise_id} entering={FadeInDown.delay(Math.min(i, 5) * 50)}>
                <RecordCard record={r} userId={uid!} open={open === r.exercise_id} onToggle={() => setOpen((o) => (o === r.exercise_id ? null : r.exercise_id))} />
              </Animated.View>
            ))}
        </View>
      ))}
      {records.length > 0 && (
        <Text variant="caption" tone="faint">
          Estimated 1RM uses Epley: weight × (1 + reps ÷ 30). Brzycki (weight × 36 ÷ (37 − reps)) is shown in the trend. Both are estimates; most accurate under 10 reps.
        </Text>
      )}
    </View>
  )
}

function RecordCard({ record: r, userId, open, onToggle }: { record: PersonalRecord; userId: string; open: boolean; onToggle: () => void }) {
  const units = useUnits()
  const w = (kg: number) => `${fmt1(kg / units.toKg)} ${units.weightUnit}`
  return (
    <Card accent={r.is_new} style={{ gap: space(3) }}>
      <Pressable onPress={onToggle} style={{ gap: space(3) }} accessibilityRole="button" accessibilityState={{ expanded: open }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(2) }}>
          <Text variant="heading" style={{ flex: 1 }} numberOfLines={1}>{r.exercise_name}</Text>
          {r.is_new && (
            <View style={{ backgroundColor: colors.accent, borderRadius: radius.pill, paddingHorizontal: space(2), paddingVertical: 2 }}>
              <Text variant="label" tone="onAccent">New PR</Text>
            </View>
          )}
          <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={18} color={colors.faint} />
        </View>
        <View style={{ flexDirection: 'row', gap: space(2) }}>
          <Metric label="Heaviest" value={w(r.heaviest_kg)} sub={`× ${r.heaviest_reps} · ${fmtShort(r.heaviest_on)}`} />
          <Metric label="Est. 1RM" value={w(r.best_1rm_kg)} sub={fmtShort(r.best_1rm_on)} highlight />
          <Metric label="Best set" value={w(r.best_volume_kg)} sub={`${fmt1(r.best_volume_weight_kg / units.toKg)} × ${r.best_volume_reps}`} />
        </View>
      </Pressable>
      {open && <E1rmTrend userId={userId} exerciseId={r.exercise_id} setsLogged={r.sets_logged} />}
    </Card>
  )
}

function Metric({ label, value, sub, highlight }: { label: string; value: string; sub: string; highlight?: boolean }) {
  return (
    <View style={{ flex: 1, backgroundColor: colors.surface2, borderRadius: radius.md, padding: space(2.5), gap: 2 }}>
      <Text variant="label" tone={highlight ? 'accent' : 'muted'}>{label}</Text>
      <Text variant="bodyStrong" numberOfLines={1}>{value}</Text>
      <Text variant="caption" tone="faint" numberOfLines={1}>{sub}</Text>
    </View>
  )
}

function E1rmTrend({ userId, exerciseId, setsLogged }: { userId: string; exerciseId: string; setsLogged: number }) {
  const units = useUnits()
  const { data = [], isLoading } = useE1rmTrend(userId, exerciseId)
  const [formula, setFormula] = useState<'epley' | 'brzycki'>('epley')
  const points = data
    .map((p) => ({ x: parseDate(p.local_date).getTime(), y: (formula === 'epley' ? p.best_1rm_kg : (p.best_brzycki_kg ?? 0)) / units.toKg }))
    .filter((p) => p.y > 0)
  if (isLoading) return <Skeleton height={120} />
  return (
    <Animated.View entering={FadeIn} style={{ gap: space(2) }}>
      <Segmented
        value={formula}
        onChange={setFormula}
        options={[
          { value: 'epley', label: 'Epley' },
          { value: 'brzycki', label: 'Brzycki' },
        ]}
      />
      {points.length >= 2 ? (
        <LineChart key={formula} points={points} height={120} formatY={(v) => fmt1(v)} startLabel={fmtShort(data[0].local_date)} endLabel={fmtShort(data[data.length - 1].local_date)} />
      ) : (
        <Text variant="caption" tone="muted">Train this lift on another day to see your estimated 1RM trend.</Text>
      )}
      <Text variant="caption" tone="faint">
        Best estimated 1RM per session · {data.length} {data.length === 1 ? 'session' : 'sessions'} · {setsLogged} weighted sets
      </Text>
    </Animated.View>
  )
}
