import { Ionicons } from '@expo/vector-icons'
import { Pressable, View } from 'react-native'
import Animated, { FadeInDown, FadeOut } from 'react-native-reanimated'
import { Avatar, Text } from '@/components/ui'
import { useDismissNudges } from '@/features/engagement/hooks'
import type { Nudge } from '@/features/engagement/types'
import { haptics } from '@/lib/haptics'
import { colors, radius, space } from '@/theme'

/** "Alex nudged you 💪" from unread nudges. In-app only; dismissing marks them read. */
export function NudgeBanner({ nudges, trainedToday }: { nudges?: Nudge[]; trainedToday: boolean }) {
  const dismiss = useDismissNudges()
  if (!nudges?.length) return null
  const first = nudges[0].display_name.split(' ')[0]
  const others = nudges.length - 1
  const title = others ? `${first} and ${others} ${others === 1 ? 'other' : 'others'} nudged you 💪` : `${first} nudged you 💪`

  return (
    <Animated.View entering={FadeInDown.duration(380)} exiting={FadeOut} style={{ flexDirection: 'row', alignItems: 'center', gap: space(3), borderRadius: radius.lg, borderWidth: 1, borderColor: 'rgba(163, 214, 79,0.3)', backgroundColor: colors.surface, padding: space(3.5) }}>
      <View style={{ flexDirection: 'row' }}>
        {nudges.slice(0, 3).map((n, i) => (
          <View key={n.id} style={{ marginLeft: i ? -12 : 0, borderRadius: 20, borderWidth: 2, borderColor: colors.surface }}>
            <Avatar name={n.display_name} url={n.avatar_url} size={34} />
          </View>
        ))}
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text variant="bodyStrong" numberOfLines={2}>{title}</Text>
        <Text variant="caption" tone="muted" numberOfLines={2}>
          {trainedToday ? 'You showed up today. They’ll see it in the feed.' : 'Your squad has your back. Even a short session counts.'}
        </Text>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Dismiss nudges"
        hitSlop={10}
        onPress={() => {
          haptics.tap()
          dismiss.mutate(nudges.map((n) => n.id))
        }}
        style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: colors.surface2, alignItems: 'center', justifyContent: 'center' }}
      >
        <Ionicons name="close" size={16} color={colors.muted} />
      </Pressable>
    </Animated.View>
  )
}
