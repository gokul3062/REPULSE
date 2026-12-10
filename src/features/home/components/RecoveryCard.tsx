import { Ionicons } from '@expo/vector-icons'
import { Pressable, View } from 'react-native'
import Animated, { FadeInDown, FadeOut } from 'react-native-reanimated'
import { Text } from '@/components/ui'
import { useRecoveryInsight } from '@/features/engagement/hooks'
import { haptics } from '@/lib/haptics'
import { colors, radius, space } from '@/theme'
import { useDayFlag } from '../hooks'

/** Gentle balance tip from logged exercises: "Your legs haven’t had any work in 9 days." Dismissable for the day. */
export function RecoveryCard({ day }: { day: string }) {
  const { data: insight } = useRecoveryInsight()
  const [dismissed, dismiss] = useDayFlag('recovery-dismissed', day)
  if (!insight || dismissed !== false) return null
  const group = insight.muscle_group
  const plural = group === 'legs' || group === 'arms' || group === 'shoulders'

  return (
    <Animated.View entering={FadeInDown.duration(380)} exiting={FadeOut} style={{ flexDirection: 'row', alignItems: 'center', gap: space(3), borderRadius: radius.lg, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, padding: space(3.5) }}>
      <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: colors.accentDim, alignItems: 'center', justifyContent: 'center' }}>
        <Ionicons name="body" size={18} color={colors.accent} />
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text variant="bodyStrong">
          Your {group} {plural ? 'haven’t' : 'hasn’t'} had any work in {insight.days} days.
        </Text>
        <Text variant="caption" tone="muted">A {group} session would balance your week.</Text>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Dismiss for today"
        hitSlop={10}
        onPress={() => {
          haptics.tap()
          dismiss()
        }}
        style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: colors.surface2, alignItems: 'center', justifyContent: 'center' }}
      >
        <Ionicons name="close" size={16} color={colors.muted} />
      </Pressable>
    </Animated.View>
  )
}
