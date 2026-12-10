import { useEffect, useMemo } from 'react'
import { StyleSheet, useWindowDimensions, View } from 'react-native'
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withTiming } from 'react-native-reanimated'
import { colors } from '@/theme'

/**
 * Ambient floating-particle background (inspired by particle simulators, but cheap and cross-platform:
 * plain Views animated on the UI thread with Reanimated).
 */
/** Deterministic pseudo-random in [0,1) — keeps render pure while looking scattered. */
function rand(i: number, k: number) {
  const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453
  return x - Math.floor(x)
}

export function ParticleField({ count = 28 }: { count?: number }) {
  const { width, height } = useWindowDimensions()
  const particles = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => ({
        key: i,
        x: rand(i, 1) * width,
        y: rand(i, 2) * height,
        size: 2 + rand(i, 3) * 4,
        drift: 30 + rand(i, 4) * 80,
        duration: 4000 + rand(i, 5) * 5000,
        delay: rand(i, 6) * 3000,
        opacity: 0.15 + rand(i, 7) * 0.45,
      })),
    [count, width, height],
  )

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <View style={styles.glow} />
      {particles.map(({ key, ...p }) => (
        <Particle key={key} {...p} />
      ))}
    </View>
  )
}

function Particle({ x, y, size, drift, duration, delay, opacity }: { x: number; y: number; size: number; drift: number; duration: number; delay: number; opacity: number }) {
  const t = useSharedValue(0)
  useEffect(() => {
    t.value = withDelay(delay, withRepeat(withTiming(1, { duration, easing: Easing.inOut(Easing.sin) }), -1, true))
  }, [t, delay, duration])

  const style = useAnimatedStyle(() => ({
    opacity: opacity * (0.4 + t.value * 0.6),
    transform: [{ translateY: -drift * t.value }, { translateX: (drift / 3) * Math.sin(t.value * Math.PI) }],
  }))

  return <Animated.View style={[{ position: 'absolute', left: x, top: y, width: size, height: size, borderRadius: size / 2, backgroundColor: colors.accent }, style]} />
}

const styles = StyleSheet.create({
  glow: {
    position: 'absolute',
    top: '-20%',
    alignSelf: 'center',
    width: 520,
    height: 520,
    borderRadius: 260,
    backgroundColor: colors.accent,
    opacity: 0.06,
  },
})
