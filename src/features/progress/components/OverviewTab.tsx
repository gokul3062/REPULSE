import { Ionicons } from '@expo/vector-icons'
import { View } from 'react-native'
import Animated, { FadeInDown } from 'react-native-reanimated'
import { Glow } from '@/components/motion/Glow'
import { AnimatedNumber, BentoTile, Card, Text } from '@/components/ui'
import { useProfile } from '@/features/profile/hooks'
import { StepsCard } from '@/features/steps/components/StepsCard'
import { useUnits } from '@/features/workouts/units'
import { onTint, space } from '@/theme'
import { liftedEquivalence, minutesEquivalence, totals, weightChange, weightTrendTone } from '../calc'
import { useBodyMetrics, useGoalWeight } from '../hooks'
import type { ActivityRow } from '../types'
import { ActivityOverview } from './ActivityOverview'
import { compact, fmt1 } from './bits'
import { StreakSection } from './StreakSection'

export function OverviewTab({ rows, today }: { rows: ActivityRow[]; today: string }) {
  const { data: profile } = useProfile()
  const units = useUnits()
  const all = totals(rows, '0000-01-01', '9999-12-31')
  const month = totals(rows, `${today.slice(0, 7)}-01`, today)

  return (
    <View style={{ gap: space(4) }}>
      <Animated.View entering={FadeInDown.duration(400)}>
        <HeroTotal volumeKg={all.volumeKg} minutes={all.minutes} toKg={units.toKg} weightUnit={units.weightUnit} />
      </Animated.View>
      <Animated.View entering={FadeInDown.delay(60).duration(400)} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space(3) }}>
        <BentoTile tint="peach" value={all.workouts} label="Total workouts" icon={<Ionicons name="barbell-outline" size={18} color={onTint} />} />
        <BentoTile tint="amber" value={month.workouts} label="This month" icon={<Ionicons name="calendar-outline" size={18} color={onTint} />} />
        <WeightTile today={today} fitnessGoal={profile?.fitness_goal ?? null} />
        <BentoTile tint="sky" value={month.minutes} label="Min this month" format={compact} icon={<Ionicons name="time-outline" size={18} color={onTint} />} />
      </Animated.View>
      <StepsCard />
      <ActivityOverview rows={rows} today={today} />
      <StreakSection rows={rows} today={today} restDays={profile?.rest_days ?? []} />
    </View>
  )
}

/** "Lifted in total" (or "Active minutes in total" before any weighted sets) with a playful comparison. */
function HeroTotal({ volumeKg, minutes, toKg, weightUnit }: { volumeKg: number; minutes: number; toKg: number; weightUnit: string }) {
  const lifted = volumeKg > 0
  const eq = lifted ? liftedEquivalence(volumeKg) : minutesEquivalence(minutes)
  return (
    <Card accent style={{ overflow: 'hidden', gap: space(1), paddingVertical: space(5) }}>
      <Glow opacity={0.1} />
      <Text variant="label" tone="muted">{lifted ? 'Lifted in total' : 'Active minutes in total'}</Text>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: space(2) }}>
        <AnimatedNumber value={lifted ? volumeKg / toKg : minutes} variant="hero" duration={1100} />
        <Text variant="heading" tone="muted">{lifted ? weightUnit : 'min'}</Text>
      </View>
      <Text tone="muted">
        {eq ? (lifted ? `That’s about ${eq}. Moved by you.` : `That’s about ${eq} of training.`) : 'Your first workout starts this counter. Make it a big one.'}
      </Text>
    </Card>
  )
}

function WeightTile({ today, fitnessGoal }: { today: string; fitnessGoal: string | null }) {
  const units = useUnits()
  const { data: entries = [] } = useBodyMetrics()
  const { data: goal = null } = useGoalWeight()
  const change = weightChange(entries, today, 30)
  const icon = <Ionicons name="scale-outline" size={18} color={onTint} />
  if (!change) return <BentoTile tint="mint" display="—" label="Log 2 weigh-ins" icon={icon} />
  // The tile colour carries the verdict: mint = moving toward your goal, coral = away from it.
  const tone = weightTrendTone(change.deltaKg, change.to.weight_kg, goal, fitnessGoal)
  const delta = change.deltaKg / units.toKg
  return (
    <BentoTile
      tint={tone === 'bad' ? 'coral' : 'mint'}
      display={`${delta > 0 ? '+' : delta < 0 ? '−' : '±'}${fmt1(Math.abs(delta))}`}
      label={`${units.weightUnit} in 30 days`}
      icon={icon}
      corner={tone === 'neutral' ? undefined : <Ionicons name={tone === 'good' ? 'trending-up' : 'alert-circle-outline'} size={16} color={onTint} />}
    />
  )
}
