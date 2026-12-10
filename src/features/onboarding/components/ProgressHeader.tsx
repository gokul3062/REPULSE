import { Ionicons } from '@expo/vector-icons'
import { Pressable, View } from 'react-native'
import Animated, { useAnimatedStyle, withSpring } from 'react-native-reanimated'
import { Text } from '@/components/ui'
import { colors, radius, space } from '@/theme'

/** Back · progress · step count, or a Skip link on optional steps (never trap people in a form). */
export function ProgressHeader({ step, total, onBack, onSkip }: { step: number; total: number; onBack?: () => void; onSkip?: () => void }) {
  const bar = useAnimatedStyle(() => ({ width: withSpring(`${((step + 1) / total) * 100}%`, { damping: 20 }) }))
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(3) }}>
      <Pressable accessibilityLabel="Back" onPress={onBack} disabled={!onBack} hitSlop={10} style={{ width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: onBack ? colors.surface2 : 'transparent' }}>
        {onBack && <Ionicons name="chevron-back" size={20} color={colors.text} />}
      </Pressable>
      <View style={{ flex: 1, height: 6, borderRadius: radius.pill, backgroundColor: colors.surface3, overflow: 'hidden' }}>
        <Animated.View style={[{ height: '100%', borderRadius: radius.pill, backgroundColor: colors.accent }, bar]} />
      </View>
      {onSkip ? (
        <Pressable accessibilityRole="button" accessibilityLabel="Skip this step" onPress={onSkip} hitSlop={12} style={{ minWidth: 36, alignItems: 'flex-end' }}>
          <Text variant="captionStrong" tone="muted">Skip</Text>
        </Pressable>
      ) : (
        <Text variant="caption" tone="muted" style={{ width: 36, textAlign: 'right' }}>{step + 1}/{total}</Text>
      )}
    </View>
  )
}
