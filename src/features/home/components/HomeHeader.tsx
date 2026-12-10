import { Ionicons } from '@expo/vector-icons'
import { Pressable, useWindowDimensions, View } from 'react-native'
import { Text } from '@/components/ui'
import type { Progression } from '@/features/engagement/types'
import { WEEK_MEDALS } from '@/features/engagement/types'
import { haptics } from '@/lib/haptics'
import { colors, space } from '@/theme'
import { LevelAvatar } from './LevelAvatar'

function greeting(hour: number) {
  if (hour < 5) return 'Late night'
  if (hour < 12) return 'Good morning'
  if (hour < 17) return 'Good afternoon'
  return 'Good evening'
}

interface Props {
  now: Date
  name: string
  avatarUrl?: string | null
  progression?: Progression
  weekStreak: number
  hasNotifications: boolean
  onOpenLevel: () => void
}

/** Greeting + level line + 🔔 (placeholder until the notifications centre ships) + level-ring avatar. */
export function HomeHeader({ now, name, avatarUrl, progression, weekStreak, hasNotifications, onOpenLevel }: Props) {
  const { width } = useWindowDimensions()
  const big = width < 360 ? 24 : 28
  const firstName = name.split(' ')[0] || 'athlete'
  const medal = [...WEEK_MEDALS].reverse().find((m) => weekStreak >= m.weeks)

  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(2.5), marginBottom: space(5) }}>
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        <Text variant="label" tone="muted" style={{ fontSize: 11 }}>{now.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'short' })}</Text>
        <Text variant="display" numberOfLines={2} style={{ fontSize: big, lineHeight: big + 2, marginTop: 2 }}>
          {greeting(now.getHours())}, <Text variant="display" tone="accent" style={{ fontSize: big, lineHeight: big + 2 }}>{firstName}</Text>
        </Text>
        {progression && (
          <Pressable onPress={onOpenLevel} accessibilityRole="button" style={{ flexDirection: 'row', alignItems: 'center', gap: space(1.5), flexWrap: 'wrap', marginTop: 2 }}>
            {medal && <Ionicons name="medal" size={14} color={medal.color} accessibilityLabel={`${medal.name} week-streak medal`} />}
            <Text variant="captionStrong" tone="accent">{progression.level_name}</Text>
            <Text variant="caption" tone="muted">
              {(progression.xp_for_next - progression.xp_into_level).toLocaleString()} XP to level {progression.level + 1}
            </Text>
          </Pressable>
        )}
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={hasNotifications ? 'Notifications, new' : 'Notifications'}
        onPress={() => haptics.tap()}
        style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' }}
      >
        <Ionicons name="notifications-outline" size={17} color={colors.text} />
        {hasNotifications && <View style={{ position: 'absolute', top: 8, right: 9, width: 8, height: 8, borderRadius: 4, backgroundColor: colors.accent, borderWidth: 1.5, borderColor: colors.surface }} />}
      </Pressable>
      <LevelAvatar name={name} url={avatarUrl} progression={progression} onPress={onOpenLevel} size={width < 360 ? 44 : 50} />
    </View>
  )
}
