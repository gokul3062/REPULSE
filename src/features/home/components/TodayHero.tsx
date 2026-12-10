import { Ionicons } from '@expo/vector-icons'
import { LinearGradient } from 'expo-linear-gradient'
import { router } from 'expo-router'
import { Pressable, View } from 'react-native'
import Animated, { FadeInDown } from 'react-native-reanimated'
import { Glow } from '@/components/motion/Glow'
import { ProgressRing } from '@/components/motion/SuccessRing'
import { Button, Text } from '@/components/ui'
import { useStartTemplate, useTodayPlan } from '@/features/plans/hooks'
import { useWorkoutSession } from '@/features/workouts/session/store'
import { colors, radius, space } from '@/theme'
import { WeekStrip } from './WeekStrip'

/**
 * The one card that answers "what do I do today?": weekly ring, today's status, today's plan and a single
 * primary action (resume → start today's planned workout → start any workout).
 */
export function TodayHero({ checkedIn, weekDays, goal, restDays, todayXp = 0, restToday = false }: { checkedIn: boolean; weekDays: string[]; goal: number; restDays: number[]; todayXp?: number; restToday?: boolean }) {
  const active = useWorkoutSession()
  const plan = useTodayPlan()
  const { start, pending } = useStartTemplate()
  const done = weekDays.length
  const pct = goal ? Math.min(1, done / goal) : 0
  const t = plan.template
  const isRest = !t && (plan.isRest || restToday)

  const planIcon: keyof typeof Ionicons.glyphMap = t ? 'barbell-outline' : isRest ? 'moon-outline' : 'calendar-outline'
  const planText = t
    ? `${t.name} · ${t.exercises.length} exercises${t.est_minutes ? ` · ~${t.est_minutes} min` : ''}`
    : isRest
      ? 'Planned rest day · steps still count'
      : 'No plan for today · set one up'

  return (
    <Animated.View entering={FadeInDown.duration(450)} style={{ borderRadius: radius.xl, overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(163, 214, 79,0.22)' }}>
      <LinearGradient colors={['#1A2410', colors.surface]} start={{ x: 0, y: 0 }} end={{ x: 0.6, y: 1 }} style={{ padding: space(4), gap: space(4) }}>
        <Glow opacity={0.14} />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(3.5) }}>
          <ProgressRing value={pct} size={78} stroke={8}>
            <Text variant="number" style={{ fontSize: 26, lineHeight: 28 }}>{done}<Text variant="caption" tone="muted">/{goal}</Text></Text>
          </ProgressRing>
          <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(2) }}>
              <Text variant="label" tone="accent" numberOfLines={1} style={{ fontSize: 11, flexShrink: 1 }}>
                {checkedIn ? 'Done for today' : active ? 'In progress' : isRest ? 'Rest day' : 'Today'}
              </Text>
              {todayXp > 0 && (
                <View style={{ borderRadius: radius.pill, backgroundColor: colors.accent, paddingHorizontal: space(2), paddingVertical: 1 }}>
                  <Text variant="label" tone="onAccent" style={{ fontSize: 10, lineHeight: 14, letterSpacing: 0.4 }}>+{todayXp} XP</Text>
                </View>
              )}
            </View>
            <Text variant="display" numberOfLines={1} adjustsFontSizeToFit style={{ fontSize: 28, lineHeight: 30, marginTop: 2 }}>
              {checkedIn ? 'Proof posted.' : active ? 'Finish strong.' : isRest ? 'Recover well.' : 'Show up today.'}
            </Text>
            <Text variant="caption" tone="muted">
              {done >= goal ? 'Weekly goal smashed 🔥' : `${goal - done} of ${goal} left this week`}
            </Text>
          </View>
        </View>

        <WeekStrip trainedDays={weekDays} restDays={restDays} />

        {!plan.isLoading && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${plan.label}: ${planText}. Open plan`}
            onPress={() => router.push('/workout/plan')}
            style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: space(2.5), paddingVertical: space(2.5), paddingHorizontal: space(3), borderRadius: radius.md, backgroundColor: pressed ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.04)' })}
          >
            <Ionicons name={planIcon} size={16} color={t ? colors.accent : colors.muted} />
            <Text variant="caption" numberOfLines={1} style={{ flex: 1, minWidth: 0 }}>{planText}</Text>
            <Ionicons name="chevron-forward" size={14} color={colors.faint} />
          </Pressable>
        )}

        {!checkedIn && (
          active ? (
            <Button title="Resume workout" icon={<Ionicons name="play" size={18} color={colors.accentText} />} onPress={() => router.navigate('/workout/session')} />
          ) : t ? (
            <Button title={`Start ${t.name}`} loading={pending === t.id} icon={<Ionicons name="flash" size={18} color={colors.accentText} />} onPress={() => start(t)} />
          ) : (
            <Button title="Start workout" icon={<Ionicons name="flash" size={18} color={colors.accentText} />} onPress={() => router.navigate('/workout')} />
          )
        )}
      </LinearGradient>
    </Animated.View>
  )
}
