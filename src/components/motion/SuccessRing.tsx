import { Ionicons } from '@expo/vector-icons'
import { useEffect } from 'react'
import { View } from 'react-native'
import Animated, { Easing, useAnimatedProps, useSharedValue, withDelay, withSpring, withTiming, ZoomIn } from 'react-native-reanimated'
import Svg, { Circle } from 'react-native-svg'
import { colors } from '@/theme'

const AnimatedCircle = Animated.createAnimatedComponent(Circle)

/** Animated progress ring that draws itself, then pops a check mark (completion celebrations). */
export function SuccessRing({ size = 140, stroke = 8 }: { size?: number; stroke?: number }) {
  const r = (size - stroke) / 2
  const circumference = 2 * Math.PI * r
  const progress = useSharedValue(0)

  useEffect(() => {
    progress.value = withTiming(1, { duration: 900, easing: Easing.out(Easing.cubic) })
  }, [progress])

  const animatedProps = useAnimatedProps(() => ({ strokeDashoffset: circumference * (1 - progress.value) }))

  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={{ position: 'absolute', transform: [{ rotate: '-90deg' }] }}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={colors.surface3} strokeWidth={stroke} fill="none" />
        <AnimatedCircle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={colors.accent}
          strokeWidth={stroke}
          strokeLinecap="round"
          fill="none"
          strokeDasharray={`${circumference} ${circumference}`}
          animatedProps={animatedProps}
        />
      </Svg>
      <Animated.View entering={ZoomIn.delay(700).springify()}>
        <Ionicons name="checkmark" size={size * 0.45} color={colors.accent} />
      </Animated.View>
    </View>
  )
}

/** Generic animated progress ring (0..1) – used by dashboards later. */
export function ProgressRing({ value, size = 64, stroke = 6, color = colors.accent, trackColor = colors.surface3, children }: { value: number; size?: number; stroke?: number; color?: string; trackColor?: string; children?: React.ReactNode }) {
  const r = (size - stroke) / 2
  const circumference = 2 * Math.PI * r
  const progress = useSharedValue(0)

  useEffect(() => {
    progress.value = withDelay(100, withSpring(Math.max(0, Math.min(1, value)), { damping: 18 }))
  }, [value, progress])

  const animatedProps = useAnimatedProps(() => ({ strokeDashoffset: circumference * (1 - progress.value) }))

  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={{ position: 'absolute', transform: [{ rotate: '-90deg' }] }}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={trackColor} strokeWidth={stroke} fill="none" />
        <AnimatedCircle cx={size / 2} cy={size / 2} r={r} stroke={color} strokeWidth={stroke} strokeLinecap="round" fill="none" strokeDasharray={`${circumference} ${circumference}`} animatedProps={animatedProps} />
      </Svg>
      {children}
    </View>
  )
}
