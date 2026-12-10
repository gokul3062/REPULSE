import { Ionicons } from '@expo/vector-icons'
import { useEffect } from 'react'
import { View } from 'react-native'
import Animated, { Easing, useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming } from 'react-native-reanimated'
import { colors } from '@/theme'

const FIRE = colors.fire

/** Streak flame: flickers while the streak is alive, grey and still at 0. */
export function Flame({ active, size = 26 }: { active: boolean; size?: number }) {
  const t = useSharedValue(0)
  useEffect(() => {
    if (!active) return
    t.set(
      withRepeat(
        withSequence(withTiming(1, { duration: 420, easing: Easing.inOut(Easing.quad) }), withTiming(0, { duration: 520, easing: Easing.inOut(Easing.quad) })),
        -1,
      ),
    )
  }, [active, t])
  const flame = useAnimatedStyle(() => ({ transform: [{ scaleY: 1 + t.value * 0.12 }, { scaleX: 1 - t.value * 0.05 }, { rotate: `${(t.value - 0.5) * 6}deg` }] }))
  const halo = useAnimatedStyle(() => ({ opacity: 0.12 + t.value * 0.18, transform: [{ scale: 1 + t.value * 0.25 }] }))

  return (
    <View style={{ width: size * 1.6, height: size * 1.6, alignItems: 'center', justifyContent: 'center' }}>
      {active && <Animated.View style={[{ position: 'absolute', width: size * 1.3, height: size * 1.3, borderRadius: size, backgroundColor: FIRE }, halo]} />}
      <Animated.View style={flame}>
        <Ionicons name="flame" size={size} color={active ? FIRE : colors.faint} />
      </Animated.View>
    </View>
  )
}
