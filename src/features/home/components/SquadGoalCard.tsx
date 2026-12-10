import { Ionicons } from '@expo/vector-icons'
import { router } from 'expo-router'
import { Pressable, View } from 'react-native'
import { Card, Skeleton, Text } from '@/components/ui'
import type { RankGap, SquadGoal } from '@/features/engagement/types'
import { haptics } from '@/lib/haptics'
import { colors, hues, space } from '@/theme'
import { compact } from '../hooks'
import { ProgressBar } from './ProgressBar'

function goalCopy(g: SquadGoal) {
  const pct = g.workout_target ? Math.min(100, Math.round((g.workout_days / g.workout_target) * 100)) : 0
  const left = Math.max(0, g.workout_target - g.workout_days)
  if (left === 0) return { pct: 100, line: 'Squad goal smashed this week 🔥' }
  return { pct, line: `Squad is ${pct}% there — ${left} ${left === 1 ? 'workout' : 'workouts'} to go` }
}

function RankRow({ rank, squadId }: { rank: RankGap; squadId?: string }) {
  const delta = rank.lastRank ? rank.lastRank - rank.rank : 0
  const arrow = delta > 0 ? 'arrow-up' : delta < 0 ? 'arrow-down' : 'remove'
  const tint = delta > 0 ? colors.success : delta < 0 ? colors.danger : colors.faint
  const detail = rank.leading
    ? rank.gapSteps > 0
      ? `${rank.gapSteps.toLocaleString()} steps ahead of ${rank.rival?.name}`
      : `level on steps with ${rank.rival?.name}`
    : rank.gapSteps > 0
      ? `${rank.gapSteps.toLocaleString()} steps behind ${rank.rival?.name}`
      : `level on steps with ${rank.rival?.name}`

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`You’re number ${rank.rank} this week, ${detail}. Open ranks`}
      onPress={() => {
        haptics.tap()
        if (squadId) router.navigate({ pathname: '/squads/[squadId]', params: { squadId, tab: 'ranks' } })
      }}
      style={{ flexDirection: 'row', alignItems: 'center', gap: space(3), paddingTop: space(3), borderTopWidth: 1, borderTopColor: colors.border }}
    >
      <View style={{ alignItems: 'center', width: 44 }}>
        <Text variant="number" style={{ fontSize: 30, lineHeight: 32 }}>#{rank.rank}</Text>
        <View style={{ flexDirection: 'row', alignItems: 'center' }} accessibilityLabel={delta ? `${Math.abs(delta)} places ${delta > 0 ? 'up' : 'down'} on last week` : 'Same as last week'}>
          <Ionicons name={arrow} size={12} color={tint} />
          {delta !== 0 && <Text variant="label" style={{ color: tint, letterSpacing: 0 }}>{Math.abs(delta)}</Text>}
        </View>
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text variant="bodyStrong">You’re #{rank.rank} of {rank.total} this week</Text>
        <Text variant="caption" tone="muted">{detail}</Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color={colors.faint} />
    </Pressable>
  )
}

/** Collective weekly progress (animated) + my rank gap in the squad. */
export function SquadGoalCard({ goal, rank, loading, squadId }: { goal?: SquadGoal; rank?: RankGap | null; loading: boolean; squadId?: string }) {
  if (!loading && !goal) return null
  if (loading || !goal) {
    return (
      <Card style={{ gap: space(3) }}>
        <Skeleton width="45%" height={14} />
        <Skeleton width="70%" height={26} />
        <Skeleton height={12} />
        <Skeleton height={8} />
      </Card>
    )
  }
  const { pct, line } = goalCopy(goal)
  const stepPct = goal.step_target ? goal.steps / goal.step_target : 0

  return (
    <Card style={{ gap: space(3) }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(2) }}>
        <Ionicons name="people" size={16} color={hues.squad} />
        <Text variant="label" tone="muted" style={{ flex: 1 }} numberOfLines={1}>Squad weekly goal</Text>
        <Text variant="number" style={{ fontSize: 26, lineHeight: 28, color: hues.squad }}>{pct}%</Text>
      </View>
      <Text variant="heading">{line}</Text>
      <View style={{ gap: space(1.5) }}>
        <ProgressBar value={goal.workout_target ? goal.workout_days / goal.workout_target : 0} height={10} color={hues.training} />
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <Text variant="caption" tone="muted">Workouts</Text>
          <Text variant="captionStrong" style={{ fontVariant: ['tabular-nums'] }}>{goal.workout_days}/{goal.workout_target}</Text>
        </View>
      </View>
      <View style={{ gap: space(1.5) }}>
        <ProgressBar value={stepPct} height={6} color={hues.steps} delay={300} />
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <Text variant="caption" tone="muted">Steps</Text>
          <Text variant="captionStrong" style={{ fontVariant: ['tabular-nums'] }}>{compact(goal.steps)}/{compact(goal.step_target)}</Text>
        </View>
      </View>
      {rank && <RankRow rank={rank} squadId={squadId} />}
    </Card>
  )
}
