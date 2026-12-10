import { Ionicons } from '@expo/vector-icons'
import { Pressable, StyleSheet, View } from 'react-native'
import Animated, { useAnimatedStyle, useSharedValue, withSpring, ZoomIn, ZoomOut } from 'react-native-reanimated'
import { haptics } from '@/lib/haptics'
import { colors, radius, space } from '@/theme'
import { Text } from './Text'

type IconName = keyof typeof Ionicons.glyphMap

/** Large selectable card (single or multi-select questions). */
export function OptionCard({ title, subtitle, icon, selected, onPress, compact }: { title: string; subtitle?: string; icon?: IconName; selected: boolean; onPress: () => void; compact?: boolean }) {
  const scale = useSharedValue(1)
  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }))

  return (
    <Animated.View style={[style, compact && { flexGrow: 1, flexBasis: '45%' }]}>
      <Pressable
        accessibilityRole={'checkbox' as const}
        accessibilityState={{ checked: selected }}
        onPressIn={() => (scale.set(withSpring(0.97)))}
        onPressOut={() => (scale.set(withSpring(1)))}
        onPress={() => {
          haptics.tap()
          onPress()
        }}
        style={[styles.card, compact && styles.compact, selected && styles.selected]}
      >
        {icon && (
          <View style={[styles.icon, selected && { backgroundColor: colors.accent }]}>
            <Ionicons name={icon} size={20} color={selected ? colors.accentText : colors.accent} />
          </View>
        )}
        <View style={{ flex: 1 }}>
          <Text variant="bodyStrong">{title}</Text>
          {subtitle && <Text variant="caption" tone="muted">{subtitle}</Text>}
        </View>
        {selected && (
          <Animated.View entering={ZoomIn.springify()} exiting={ZoomOut.duration(120)}>
            <Ionicons name="checkmark-circle" size={22} color={colors.accent} />
          </Animated.View>
        )}
      </Pressable>
    </Animated.View>
  )
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: space(3), padding: space(4), borderRadius: radius.lg, borderWidth: 1.5, borderColor: colors.border, backgroundColor: colors.surface },
  compact: { padding: space(3) },
  selected: { borderColor: colors.accent, backgroundColor: colors.accentSurface },
  icon: { width: 40, height: 40, borderRadius: 12, backgroundColor: colors.accentDim, alignItems: 'center', justifyContent: 'center' },
})
