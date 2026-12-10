import { Ionicons } from '@expo/vector-icons'
import { LinearGradient } from 'expo-linear-gradient'
import { router } from 'expo-router'
import { StyleSheet, View } from 'react-native'
import Animated, { FadeInDown } from 'react-native-reanimated'
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg'
import { Avatar, Button, Text } from '@/components/ui'
import { useStartTemplate, useTodayPlan } from '@/features/plans/hooks'
import { useWorkoutSession } from '@/features/workouts/session/store'
import { colors, hues, radius, space } from '@/theme'

type Mood = 'train' | 'rest' | 'done'

/** Three soft hues per mood, blended as a mesh: colour that comes from the moment, not from painted chrome. */
/** Analogous pairs only (warm with warm, cool with cool) so the blend stays clean, never muddy. */
const MESH: Record<Mood, readonly [string, string]> = {
  train: [hues.training, hues.rose],
  rest: [hues.squad, hues.steps],
  done: [hues.steps, hues.squad],
}

function Mesh({ mood }: { mood: Mood }) {
  const [a, b] = MESH[mood]
  const blobs = [
    { id: `m-${mood}-1`, color: a, cx: '50%', cy: '18%', r: '80%', o: 0.4 },
    { id: `m-${mood}-2`, color: b, cx: '100%', cy: '100%', r: '70%', o: 0.26 },
  ]
  return (
    <Svg width="100%" height="100%" style={StyleSheet.absoluteFill}>
      <Defs>
        {blobs.map((g) => (
          <RadialGradient key={g.id} id={g.id} cx={g.cx} cy={g.cy} rx={g.r} ry={g.r} fx={g.cx} fy={g.cy}>
            <Stop offset="0" stopColor={g.color} stopOpacity={g.o} />
            <Stop offset="1" stopColor={g.color} stopOpacity={0} />
          </RadialGradient>
        ))}
      </Defs>
      {blobs.map((g) => (
        <Rect key={g.id} x="0" y="0" width="100%" height="100%" fill={`url(#${g.id})`} />
      ))}
    </Svg>
  )
}

/**
 * Today, as one calm, colourful card centred on the person's own character (it floats, blinks and sways): what
 * today is, one line of context, one action. The mesh colours follow the mood of the day.
 */
export function TodayCard({ name, avatarUrl, checkedIn, restToday, weekDone, weekGoal }: { name: string; avatarUrl?: string | null; checkedIn: boolean; restToday: boolean; weekDone: number; weekGoal: number }) {
  const active = useWorkoutSession()
  const plan = useTodayPlan()
  const { start, pending } = useStartTemplate()
  const t = plan.template
  const isRest = !t && (plan.isRest || restToday)
  const mood: Mood = checkedIn ? 'done' : isRest ? 'rest' : 'train'

  const eyebrow = checkedIn ? 'Done for today' : active ? 'In progress' : isRest ? 'Rest day' : t ? 'Today’s plan' : 'Today'
  const title = checkedIn ? 'Proof posted.' : active ? 'Finish strong.' : t ? t.name : isRest ? 'Recover well.' : 'Show up today.'
  const sub = checkedIn
    ? weekDone >= weekGoal ? 'Weekly goal smashed. Legend.' : `${weekGoal - weekDone} more ${weekGoal - weekDone === 1 ? 'day' : 'days'} for your weekly goal.`
    : t ? `${t.exercises.length} exercises${t.est_minutes ? ` · ~${t.est_minutes} min` : ''}`
      : isRest ? 'Steps and stretching still count.' : `Day ${weekDone + 1} of ${weekGoal} this week.`

  return (
    <Animated.View entering={FadeInDown.duration(420)} style={{ borderRadius: radius.xl, overflow: 'hidden', backgroundColor: colors.surface }}>
      <Mesh mood={mood} />
      <LinearGradient colors={['rgba(18,20,24,0)', 'rgba(18,20,24,0.35)']} start={{ x: 0.5, y: 0.35 }} end={{ x: 0.5, y: 1 }} style={StyleSheet.absoluteFill} />
      <View style={{ alignItems: 'center', paddingHorizontal: space(5), paddingTop: space(6), paddingBottom: space(5) }}>
        <Avatar name={name} url={avatarUrl} size={128} animated bare sway />
        <Text variant="label" style={{ color: 'rgba(255,255,255,0.7)', marginTop: space(3) }}>{eyebrow}</Text>
        <Text variant="display" numberOfLines={2} style={{ fontSize: 34, lineHeight: 38, color: '#FFFFFF', textAlign: 'center', marginTop: space(1) }}>{title}</Text>
        <Text variant="caption" numberOfLines={2} style={{ color: 'rgba(255,255,255,0.78)', textAlign: 'center', marginTop: space(1) }}>{sub}</Text>
        <View style={{ marginTop: space(5) }}>
          {checkedIn ? (
            <Button size="sm" variant="secondary" title="Plan tomorrow" icon={<Ionicons name="calendar-outline" size={16} color={colors.text} />} onPress={() => router.push('/workout/plan')} />
          ) : active ? (
            <Button size="sm" title="Resume workout" icon={<Ionicons name="play" size={16} color={colors.accentText} />} onPress={() => router.navigate('/workout/session')} />
          ) : t ? (
            <Button size="sm" title={`Start ${t.name}`} loading={pending === t.id} icon={<Ionicons name="flash" size={16} color={colors.accentText} />} onPress={() => start(t)} />
          ) : (
            <Button size="sm" title={isRest ? 'Train anyway' : 'Start workout'} icon={<Ionicons name="flash" size={16} color={colors.accentText} />} onPress={() => router.navigate('/workout')} />
          )}
        </View>
      </View>
    </Animated.View>
  )
}
