import { Ionicons } from '@expo/vector-icons'
import { router } from 'expo-router'
import { Pressable, View } from 'react-native'
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated'
import { Text } from '@/components/ui'
import { haptics } from '@/lib/haptics'
import { colors, radius, space } from '@/theme'
import { pickRecoveryInsight } from '../data'
import { useInsightDismissal, useMuscleStats } from '../hooks'

/**
 * One-sentence training nudge from muscle_stats ("Chest is still recovering. Try back or legs today.").
 * Taps through to /muscles; the X hides it for the rest of the day. Renders nothing while loading or if dismissed.
 */
export function RecoveryInsight() {
  const { data } = useMuscleStats(28)
  const { dismissed, ready, dismiss } = useInsightDismissal()
  const sentence = data ? pickRecoveryInsight(data) : null
  if (!ready || dismissed || !sentence) return null

  return (
    <Animated.View entering={FadeIn.duration(250)} exiting={FadeOut.duration(200)}>
      <Pressable
        accessibilityRole="button"
        accessibilityHint="Opens the muscle map"
        onPress={() => router.push('/muscles')}
        style={({ pressed }) => ({
          flexDirection: 'row',
          alignItems: 'center',
          gap: space(3),
          padding: space(3),
          paddingRight: space(2),
          borderRadius: radius.lg,
          borderWidth: 1,
          borderColor: colors.border,
          backgroundColor: pressed ? colors.surface2 : colors.surface,
        })}
      >
        <View style={{ width: 36, height: 36, borderRadius: 12, backgroundColor: colors.accentDim, alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name="body" size={18} color={colors.accent} />
        </View>
        <Text variant="caption" style={{ flex: 1 }}>{sentence}</Text>
        <Pressable
          accessibilityLabel="Dismiss for today"
          hitSlop={10}
          onPress={() => {
            haptics.tap()
            dismiss()
          }}
          style={{ padding: space(1) }}
        >
          <Ionicons name="close" size={18} color={colors.faint} />
        </Pressable>
      </Pressable>
    </Animated.View>
  )
}
