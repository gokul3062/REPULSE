import { Pressable, View } from 'react-native'
import Animated, { useAnimatedStyle, withSpring } from 'react-native-reanimated'
import { haptics } from '@/lib/haptics'
import { colors, space } from '@/theme'
import { Text } from './Text'

/** Labelled switch with a spring thumb. */
export function Toggle({ label, hint, value, onChange }: { label: string; hint?: string; value: boolean; onChange: (v: boolean) => void }) {
  const thumb = useAnimatedStyle(() => ({ transform: [{ translateX: withSpring(value ? 20 : 0, { damping: 18 }) }] }))
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityState={{ checked: value }}
      onPress={() => {
        haptics.tap()
        onChange(!value)
      }}
      style={{ flexDirection: 'row', alignItems: 'center', gap: space(3) }}
    >
      <View style={{ flex: 1 }}>
        <Text variant="bodyStrong">{label}</Text>
        {hint && <Text variant="caption" tone="muted">{hint}</Text>}
      </View>
      <View style={{ width: 48, height: 28, borderRadius: 14, padding: 3, backgroundColor: value ? colors.accent : colors.surface3 }}>
        <Animated.View style={[{ width: 22, height: 22, borderRadius: 11, backgroundColor: value ? colors.accentText : colors.text }, thumb]} />
      </View>
    </Pressable>
  )
}
