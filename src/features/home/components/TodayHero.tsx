import { Ionicons } from '@expo/vector-icons'
import { LinearGradient } from 'expo-linear-gradient'
import { router } from 'expo-router'
import { View } from 'react-native'
import Animated, { FadeInDown } from 'react-native-reanimated'
import { Glow } from '@/components/motion/Glow'
import { ProgressRing } from '@/components/motion/SuccessRing'
import { Button, Text } from '@/components/ui'
import { useWorkoutSession } from '@/features/workouts/session/store'
import { colors, radius, space } from '@/theme'
import { WeekStrip } from './WeekStrip'

/** Hero: weekly goal ring + today's status + the one primary action. */
export function TodayHero({ checkedIn, weekDays, goal, restDays, todayXp = 0, restToday = false }: { checkedIn: boolean; weekDays: string[]; goal: number; restDays: number[]; todayXp?: number; restToday?: boolean }) {
  const active = useWorkoutSession()
  const done = weekDays.length
  const pct = goal ? Math.min(1, done / goal) : 0

  return (
    <Animated.View entering={FadeInDown.duration(450)} style={{ borderRadius: radius.xl, overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(163, 214, 79,0.22)' }}>
      <LinearGradient colors={['#1A2410', colors.surface]} start={{ x: 0, y: 0 }} end={{ x: 0.6, y: 1 }} style={{ padding: space(5), gap: space(5) }}>
        <Glow opacity={0.14} />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(4) }}>
          <ProgressRing value={pct} size={92} stroke={9}>
            <Text variant="number" style={{ fontSize: 30, lineHeight: 32 }}>{done}<Text variant="caption" tone="muted">/{goal}</Text></Text>
          </ProgressRing>
          <View style={{ flex: 1, minWidth: 0, gap: space(1) }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(2), flexWrap: 'wrap' }}>
              <Text variant="label" tone="accent">{checkedIn ? 'Done for today' : active ? 'Workout in progress' : restToday ? 'Rest day' : 'Today'}</Text>
              {todayXp > 0 && (
                <View style={{ borderRadius: radius.pill, backgroundColor: colors.accent, paddingHorizontal: space(2), paddingVertical: 1 }}>
                  <Text variant="label" tone="onAccent" style={{ letterSpacing: 0.4 }}>+{todayXp} XP</Text>
                </View>
              )}
            </View>
            <Text variant="display" style={{ fontSize: 34, lineHeight: 34 }}>
              {checkedIn ? 'Proof posted.' : active ? 'Finish strong.' : restToday ? 'Recover well.' : 'Show up today.'}
            </Text>
            <Text variant="caption" tone="muted">
              {done >= goal ? 'Weekly goal smashed 🔥' : `${goal - done} of ${goal} left this week`}
            </Text>
          </View>
        </View>

        <WeekStrip trainedDays={weekDays} restDays={restDays} />

        {!checkedIn && (
          <Button
            title={active ? 'Resume workout' : 'Start workout'}
            icon={<Ionicons name={active ? 'play' : 'flash'} size={18} color={colors.accentText} />}
            onPress={() => router.navigate(active ? '/workout/session' : '/workout')}
          />
        )}
      </LinearGradient>
    </Animated.View>
  )
}
