import { Pressable, View } from 'react-native'
import { ProgressRing } from '@/components/motion/SuccessRing'
import { Avatar, Text } from '@/components/ui'
import type { Progression } from '@/features/engagement/types'
import { haptics } from '@/lib/haptics'
import { colors, radius } from '@/theme'

/** Avatar wrapped in a level-progress ring (xp_into_level / xp_for_next) with a level pill. */
export function LevelAvatar({ name, url, progression, onPress, size = 58 }: { name: string; url?: string | null; progression?: Progression; onPress: () => void; size?: number }) {
  const pct = progression ? progression.xp_into_level / Math.max(1, progression.xp_for_next) : 0
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={progression ? `Level ${progression.level} ${progression.level_name}. ${progression.xp_for_next - progression.xp_into_level} XP to the next level. Open level details` : 'Open level details'}
      onPress={() => {
        haptics.tap()
        onPress()
      }}
      hitSlop={6}
    >
      <ProgressRing value={pct} size={size} stroke={4}>
        <Avatar name={name} url={url} size={size - 14} />
      </ProgressRing>
      <View style={{ position: 'absolute', bottom: -6, alignSelf: 'center', backgroundColor: colors.accent, borderRadius: radius.pill, paddingHorizontal: 6, paddingVertical: 1, borderWidth: 2, borderColor: colors.bg }}>
        <Text variant="label" tone="onAccent" style={{ fontSize: 10, lineHeight: 12, letterSpacing: 0.6 }}>
          {progression ? `LV ${progression.level}` : 'LV –'}
        </Text>
      </View>
    </Pressable>
  )
}
