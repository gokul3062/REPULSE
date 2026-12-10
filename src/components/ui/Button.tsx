import type { ReactNode } from 'react'
import { ActivityIndicator, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native'
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated'
import { haptics } from '@/lib/haptics'
import { colors, radius, space } from '@/theme'
import { Text } from './Text'

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger'

interface Props {
  title?: string
  children?: ReactNode
  icon?: ReactNode
  onPress?: () => void
  variant?: Variant
  loading?: boolean
  disabled?: boolean
  size?: 'md' | 'sm'
  style?: StyleProp<ViewStyle>
}

const bg: Record<Variant, string> = {
  primary: colors.accent,
  secondary: colors.surface3,
  ghost: 'transparent',
  danger: colors.dangerDim,
}

export function Button({ title, children, icon, onPress, variant = 'primary', loading, disabled, size = 'md', style }: Props) {
  const scale = useSharedValue(1)
  const animated = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }))
  const isDisabled = disabled || loading
  // A disabled primary turns into a quiet grey pill instead of a muddy half-transparent accent.
  const inert = variant === 'primary' && disabled && !loading
  const tone = inert ? 'faint' : variant === 'primary' ? 'onAccent' : variant === 'danger' ? 'danger' : variant === 'ghost' ? 'muted' : 'default'

  return (
    <Animated.View style={[animated, style]}>
      <Pressable
        accessibilityRole="button"
        disabled={isDisabled}
        onPressIn={() => (scale.set(withSpring(0.97, { damping: 20 })))}
        onPressOut={() => (scale.set(withSpring(1, { damping: 20 })))}
        onPress={() => {
          haptics.tap()
          onPress?.()
        }}
        style={[
          styles.base,
          size === 'sm' && styles.sm,
          { backgroundColor: inert ? colors.surface2 : bg[variant], opacity: inert || loading ? 1 : isDisabled ? 0.5 : 1 },
        ]}
      >
        {loading ? (
          <ActivityIndicator color={variant === 'primary' ? colors.accentText : colors.text} />
        ) : (
          <View style={styles.row}>
            {icon}
            {title ? <Text variant="bodyStrong" tone={tone}>{title}</Text> : children}
          </View>
        )}
      </Pressable>
    </Animated.View>
  )
}

const styles = StyleSheet.create({
  base: { minHeight: 52, borderRadius: radius.pill, paddingHorizontal: space(5), alignItems: 'center', justifyContent: 'center' },
  sm: { minHeight: 38, paddingHorizontal: space(3.5), borderRadius: radius.pill },
  row: { flexDirection: 'row', alignItems: 'center', gap: space(2) },
})
