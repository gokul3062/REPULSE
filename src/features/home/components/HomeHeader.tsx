import { Ionicons } from '@expo/vector-icons'
import { router } from 'expo-router'
import { useEffect, useState } from 'react'
import { Pressable, View } from 'react-native'
import Animated, { FadeInDown, FadeOutUp } from 'react-native-reanimated'
import { Lottie } from '@/components/motion/Lottie'
import { Text } from '@/components/ui'
import type { Progression, RankGap } from '@/features/engagement/types'
import { haptics } from '@/lib/haptics'
import { hueAlpha, hues, radius, space } from '@/theme'
import { LevelAvatar } from './LevelAvatar'

type IconName = keyof typeof Ionicons.glyphMap
type Line = { icon: IconName; hue: string; text: string; onPress?: () => void }

function greeting(hour: number): Line {
  if (hour < 5) return { text: 'Late night', icon: 'moon', hue: hues.squad }
  if (hour < 12) return { text: 'Good morning', icon: 'sunny', hue: hues.missions }
  if (hour < 17) return { text: 'Good afternoon', icon: 'partly-sunny', hue: hues.missions }
  return { text: 'Good evening', icon: 'moon', hue: hues.squad }
}

/** One small line that rolls to the next fact every few seconds (fade + slide). Tap = open what it's about. */
function Ticker({ lines }: { lines: Line[] }) {
  const [i, setI] = useState(0)
  useEffect(() => {
    if (lines.length < 2) return
    const id = setInterval(() => setI((n) => (n + 1) % lines.length), 3600)
    return () => clearInterval(id)
  }, [lines.length])
  const line = lines[i % lines.length]
  return (
    <Pressable
      accessibilityRole={line.onPress ? 'button' : 'text'}
      accessibilityLabel={line.text}
      disabled={!line.onPress}
      onPress={() => {
        haptics.tap()
        line.onPress?.()
      }}
      style={{ height: 18, overflow: 'hidden' }}
    >
      <Animated.View key={i} entering={FadeInDown.duration(320)} exiting={FadeOutUp.duration(220)} style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
        <Ionicons name={line.icon} size={12} color={line.hue} />
        <Text variant="caption" tone="muted" numberOfLines={1} style={{ flexShrink: 1 }}>{line.text}</Text>
      </Animated.View>
    </Pressable>
  )
}

interface Props {
  now: Date
  name: string
  avatarUrl?: string | null
  progression?: Progression
  streak: number
  weekDone: number
  weekGoal: number
  rank?: RankGap | null
  squadId?: string
  squadName?: string
  onOpenStreak: () => void
  onOpenLevel: () => void
}

/**
 * Small, neat Home header: my avatar in its level ring · my name with a rolling ticker underneath (greeting →
 * streak → squad rank → XP to next level → this week) · a streak pill with a live flame.
 */
export function HomeHeader({ now, name, avatarUrl, progression, streak, weekDone, weekGoal, rank, squadId, squadName, onOpenStreak, onOpenLevel }: Props) {
  const firstName = name.split(' ')[0] || 'athlete'
  const g = greeting(now.getHours())
  const lines: Line[] = [
    { ...g, text: `${g.text} · ${now.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })}` },
    ...(rank && rank.total > 1 && squadId
      ? [{ icon: 'trophy' as IconName, hue: hues.squad, text: `#${rank.rank} of ${rank.total} in ${squadName ?? 'your squad'}`, onPress: () => router.navigate({ pathname: '/squads/[squadId]', params: { squadId, tab: 'ranks' } }) }]
      : []),
    ...(progression ? [{ icon: 'sparkles' as IconName, hue: hues.level, text: `${(progression.xp_for_next - progression.xp_into_level).toLocaleString()} XP to level ${progression.level + 1}`, onPress: onOpenLevel }] : []),
    { icon: 'barbell', hue: hues.training, text: `${weekDone} of ${weekGoal} workouts this week`, onPress: () => router.navigate('/progress') },
  ]

  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(3) }}>
      <LevelAvatar name={name} url={avatarUrl} progression={progression} onPress={onOpenLevel} size={48} animated />
      <View style={{ flex: 1, minWidth: 0, gap: 1 }}>
        <Text variant="title" numberOfLines={1} style={{ fontSize: 20, lineHeight: 25 }}>{firstName}</Text>
        <Ticker lines={lines} />
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${streak} day streak. How streaks work`}
        onPress={() => {
          haptics.tap()
          onOpenStreak()
        }}
        style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 2, height: 36, paddingLeft: space(1.5), paddingRight: space(3), borderRadius: radius.pill, backgroundColor: hueAlpha(hues.missions, pressed ? 0.24 : 0.13) })}
      >
        {streak > 0 ? <Lottie name="streak" size={24} /> : <Ionicons name="flame-outline" size={16} color={hues.missions} style={{ marginHorizontal: 4 }} />}
        <Text variant="captionStrong" style={{ color: hues.missions, fontVariant: ['tabular-nums'] }}>{streak}</Text>
      </Pressable>
    </View>
  )
}
