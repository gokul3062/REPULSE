import { Ionicons } from '@expo/vector-icons'
import { LinearGradient } from 'expo-linear-gradient'
import { useEffect, useState } from 'react'
import { Pressable, View } from 'react-native'
import Animated, { FadeIn, ZoomIn } from 'react-native-reanimated'
import { ProgressRing } from '@/components/motion/SuccessRing'
import { Skeleton, Text } from '@/components/ui'
import { useDayFlag } from '@/features/home/hooks'
import { celebrate } from '@/lib/celebrate'
import { haptics } from '@/lib/haptics'
import { colors, hueAlpha, hues, radius, space } from '@/theme'
import { iconFor, monthlyProgress } from '../format'
import { useMonthlyChallenges } from '../hooks'
import type { MonthlyChallenge, MonthlyUnit } from '../types'

/** Each challenge wears the hue of what it measures (training, movement, squad), so colour keeps one meaning. */
const HUE: Record<MonthlyUnit, string> = {
  workouts: hues.training,
  kg: hues.training,
  days: hues.missions,
  minutes: hues.steps,
  cheers: hues.squad,
  comments: hues.squad,
}

/** A medal tile: a ring that fills in the challenge's hue and turns into an "earned" medal when done. */
function Medal({ c, index, selected, onPress }: { c: MonthlyChallenge; index: number; selected: boolean; onPress: () => void }) {
  const hue = HUE[c.unit] ?? hues.rose
  const pct = Math.min(1, c.progress / Math.max(1, c.target))
  return (
    <Animated.View entering={FadeIn.delay(index * 70).duration(280)} style={{ flex: 1, minWidth: 0 }}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ selected }}
        accessibilityLabel={`${c.title}. ${c.done ? 'Earned' : `${Math.round(pct * 100)} percent`}`}
        onPress={onPress}
        style={({ pressed }) => ({ alignItems: 'center', gap: space(2), paddingVertical: space(3.5), paddingHorizontal: space(1.5), borderRadius: radius.lg, backgroundColor: selected ? hueAlpha(hue, 0.12) : 'rgba(255,255,255,0.03)', borderWidth: 1, borderColor: selected ? hueAlpha(hue, 0.4) : 'transparent', opacity: pressed ? 0.8 : 1 })}
      >
        {c.done ? (
          <Animated.View entering={ZoomIn.springify()} style={{ width: 60, height: 60, borderRadius: 30, backgroundColor: hue, alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name="medal" size={28} color={colors.accentText} />
          </Animated.View>
        ) : (
          <ProgressRing value={pct} size={60} stroke={6} color={hue} trackColor={hueAlpha(hue, 0.16)}>
            <Ionicons name={iconFor(c.icon)} size={22} color={hue} />
          </ProgressRing>
        )}
        <Text variant="captionStrong" numberOfLines={2} style={{ textAlign: 'center', fontSize: 12, lineHeight: 15, minHeight: 30 }}>{c.title}</Text>
        <Text variant="label" style={{ color: c.done ? hue : colors.muted, letterSpacing: 0.6 }}>{c.done ? 'Earned' : `${Math.round(pct * 100)}%`}</Text>
      </Pressable>
    </Animated.View>
  )
}

/**
 * Home: this month's three personal challenges as medal tiles (deterministic per member and month, sized from the
 * weekly goal), a countdown and a pace line – "ahead / on / behind pace" compares progress with how much of the
 * month has gone. Tap a medal for its numbers. Celebrates once when all three are earned.
 */
export function MonthlyChallengesCard() {
  const { data, isLoading, error } = useMonthlyChallenges()
  const [selected, setSelected] = useState<string | null>(null)
  const done = data?.filter((c) => c.done).length ?? 0
  const allDone = !!data?.length && done === data.length
  const [celebrated, markCelebrated] = useDayFlag('monthly-challenges-celebrated', data?.[0]?.month_start)

  useEffect(() => {
    if (allDone && celebrated === false) {
      celebrate()
      markCelebrated()
    }
  }, [allDone, celebrated, markCelebrated])

  if (error) return null
  const first = data?.[0]
  const daysLeft = first?.days_left ?? 0
  const monthName = first ? new Date(`${first.month_start}T12:00:00`).toLocaleDateString(undefined, { month: 'long' }) : ''
  const totalDays = first ? Math.round((Date.parse(`${first.month_end}T12:00:00`) - Date.parse(`${first.month_start}T12:00:00`)) / 86_400_000) + 1 : 30
  const elapsed = Math.min(1, Math.max(0, (totalDays - daysLeft) / totalDays))
  const avg = data?.length ? data.reduce((s, c) => s + Math.min(1, c.progress / Math.max(1, c.target)), 0) / data.length : 0
  const pace = allDone ? 'All three earned. That’s consistency 🎉' : avg >= elapsed + 0.08 ? 'Ahead of pace – keep the streak rolling.' : avg >= elapsed - 0.08 ? 'Right on pace.' : 'A little behind pace – one good week fixes it.'
  const pick = data?.find((c) => c.key === selected)

  return (
    <View style={{ borderRadius: radius.xl, overflow: 'hidden', backgroundColor: colors.surface }}>
      <LinearGradient colors={[hueAlpha(hues.rose, 0.16), 'rgba(0,0,0,0)']} start={{ x: 0, y: 0 }} end={{ x: 0.9, y: 0.6 }} style={{ padding: space(5), gap: space(4) }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(3) }}>
          <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
            <Text variant="label" style={{ color: hues.rose }}>Monthly quest</Text>
            <Text variant="title" numberOfLines={1} style={{ fontSize: 20, lineHeight: 26 }}>{monthName || 'This month'}</Text>
          </View>
          <View style={{ alignItems: 'center', borderRadius: radius.lg, paddingHorizontal: space(3), paddingVertical: space(1.5), backgroundColor: hueAlpha(hues.rose, 0.14) }}>
            <Text variant="number" style={{ fontSize: 22, lineHeight: 24, color: hues.rose }}>{daysLeft}</Text>
            <Text variant="label" tone="muted" style={{ fontSize: 9, letterSpacing: 0.8 }}>{daysLeft === 1 ? 'day left' : 'days left'}</Text>
          </View>
        </View>

        {isLoading || !data ? (
          <View style={{ flexDirection: 'row', gap: space(2) }}>
            {[0, 1, 2].map((i) => (
              <View key={i} style={{ flex: 1 }}>
                <Skeleton height={140} r={radius.lg} />
              </View>
            ))}
          </View>
        ) : (
          <View style={{ flexDirection: 'row', gap: space(2) }}>
            {data.map((c, i) => (
              <Medal
                key={c.key}
                c={c}
                index={i}
                selected={selected === c.key}
                onPress={() => {
                  haptics.tap()
                  setSelected((s) => (s === c.key ? null : c.key))
                }}
              />
            ))}
          </View>
        )}

        {/* Month timeline: how much of the month is gone (track) vs. my average progress (fill). */}
        <View style={{ gap: space(2) }}>
          <View style={{ height: 8, borderRadius: radius.pill, backgroundColor: 'rgba(255,255,255,0.06)', overflow: 'hidden' }}>
            <View style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: `${elapsed * 100}%`, backgroundColor: 'rgba(255,255,255,0.1)' }} />
            <View style={{ width: `${avg * 100}%`, height: '100%', borderRadius: radius.pill, backgroundColor: hues.rose }} />
          </View>
          {pick ? (
            <Animated.View key={pick.key} entering={FadeIn.duration(200)} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: space(2) }}>
              <Text variant="caption" numberOfLines={1} style={{ flex: 1, minWidth: 0 }}>{pick.title}</Text>
              <Text variant="captionStrong" style={{ color: HUE[pick.unit] ?? hues.rose, fontVariant: ['tabular-nums'] }}>{monthlyProgress(pick.unit, pick.progress, pick.target)}</Text>
            </Animated.View>
          ) : (
            <Text variant="caption" tone="muted">{pace}</Text>
          )}
        </View>
      </LinearGradient>
    </View>
  )
}
