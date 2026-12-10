import { Ionicons } from '@expo/vector-icons'
import { router } from 'expo-router'
import { Pressable, View } from 'react-native'
import { Text } from '@/components/ui'
import type { Mission } from '@/features/engagement/types'
import { useTodaySteps } from '@/features/steps/hooks'
import { haptics } from '@/lib/haptics'
import { colors, fonts, hueAlpha, hues, radius, space } from '@/theme'
import { compact } from '../hooks'
import { ProgressBar } from './ProgressBar'

type IconName = keyof typeof Ionicons.glyphMap

function Stat({ hue, icon, label, value, of, pct, first }: { hue: string; icon: IconName; label: string; value: string; of: string; pct: number; first?: boolean }) {
  return (
    <View style={{ flex: 1, minWidth: 0, gap: space(2), paddingHorizontal: space(3), borderLeftWidth: first ? 0 : 1, borderColor: colors.border }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(1.5) }}>
        <Ionicons name={icon} size={13} color={hue} />
        <Text variant="caption" tone="muted" numberOfLines={1} style={{ fontSize: 12 }}>{label}</Text>
      </View>
      <Text numberOfLines={1} style={{ fontFamily: fonts.display, fontSize: 26, lineHeight: 28, color: colors.text }}>
        {value}
        <Text style={{ fontFamily: fonts.medium, fontSize: 12, color: colors.faint }}> {of}</Text>
      </Text>
      <ProgressBar value={pct} height={4} color={hue} track={hueAlpha(hue, 0.14)} />
    </View>
  )
}

/**
 * Today at a glance: three equal columns – week (coral), steps (teal), missions (amber) – each a number and a
 * slim bar in its own hue. Tap → the Progress tab for the full story.
 */
export function WeekSummary({ weekDone, weekGoal, stepGoal, missions }: { weekDone: number; weekGoal: number; stepGoal: number; missions?: Mission[] }) {
  const { data: stepLog } = useTodaySteps()
  const steps = stepLog?.steps ?? 0
  const missionsDone = missions?.filter((m) => m.done).length ?? 0
  const missionsTotal = missions?.length || 3

  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={`This week: ${weekDone} of ${weekGoal} workouts, ${steps} steps today, ${missionsDone} of ${missionsTotal} missions. Open progress`}
      onPress={() => {
        haptics.tap()
        router.navigate('/progress')
      }}
      style={({ pressed }) => ({ flexDirection: 'row', paddingVertical: space(4), paddingHorizontal: space(1), borderRadius: radius.xl, backgroundColor: pressed ? colors.surface2 : colors.surface })}
    >
      <Stat first hue={hues.training} icon="barbell" label="This week" value={`${weekDone}`} of={`/ ${weekGoal}`} pct={weekGoal ? weekDone / weekGoal : 0} />
      <Stat hue={hues.steps} icon="footsteps" label="Steps" value={compact(steps)} of={`/ ${compact(stepGoal)}`} pct={steps / Math.max(1, stepGoal)} />
      <Stat hue={hues.missions} icon="flag" label="Missions" value={`${missionsDone}`} of={`/ ${missionsTotal}`} pct={missionsDone / missionsTotal} />
    </Pressable>
  )
}
