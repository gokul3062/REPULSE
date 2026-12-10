import { useEffect } from 'react'
import { View } from 'react-native'
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated'
import { colors, radius } from '@/theme'

/** Horizontal bar that fills to `value` (0..1) with an ease-out animation. */
export function ProgressBar({ value, height = 10, color = colors.accent, track = colors.surface3, delay = 150 }: { value: number; height?: number; color?: string; track?: string; delay?: number }) {
  const w = useSharedValue(0)
  useEffect(() => {
    w.set(withDelay(delay, withTiming(Math.max(0, Math.min(1, value || 0)), { duration: 900, easing: Easing.out(Easing.cubic) })))
  }, [value, delay, w])
  const fill = useAnimatedStyle(() => ({ width: `${w.value * 100}%` }))
  return (
    <View style={{ height, borderRadius: radius.pill, backgroundColor: track, overflow: 'hidden' }}>
      <Animated.View style={[{ height: '100%', borderRadius: radius.pill, backgroundColor: color }, fill]} />
    </View>
  )
}
