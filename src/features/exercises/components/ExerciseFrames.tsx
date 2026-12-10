import { Ionicons } from '@expo/vector-icons'
import { Image } from 'expo-image'
import { useEffect } from 'react'
import { StyleSheet, View } from 'react-native'
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated'
import { Text } from '@/components/ui'
import { useNow } from '@/lib/useNow'
import { colors, radius, space } from '@/theme'

const FRAME_MS = 1000

function Frame({ uri, label }: { uri: string; label?: string }) {
  return (
    <View style={{ flex: 1, gap: space(1.5) }}>
      <Image source={{ uri }} cachePolicy="memory-disk" contentFit="cover" accessibilityIgnoresInvertColors style={{ width: '100%', aspectRatio: 4 / 3, borderRadius: radius.lg, backgroundColor: colors.accentDim }} />
      {label && <Text variant="caption" tone="muted" style={{ textAlign: 'center' }}>{label}</Text>}
    </View>
  )
}

/** Two stacked frames, cross-fading every second so the movement reads like a loop. */
function Loop({ start, end }: { start: string; end: string }) {
  const now = useNow()
  const showEnd = Math.floor(now / FRAME_MS) % 2 === 1
  const o = useSharedValue(0)
  useEffect(() => {
    o.set(withTiming(showEnd ? 1 : 0, { duration: 260 }))
  }, [o, showEnd])
  const top = useAnimatedStyle(() => ({ opacity: o.value }))
  const img = { width: '100%', height: '100%' } as const
  return (
    <View accessibilityRole="image" accessibilityLabel="Start and end position, alternating" style={{ width: '100%', aspectRatio: 4 / 3, borderRadius: radius.xl, overflow: 'hidden', backgroundColor: colors.accentDim }}>
      <Image source={{ uri: start }} cachePolicy="memory-disk" contentFit="cover" style={img} />
      <Animated.View style={[StyleSheet.absoluteFill, top]}>
        <Image source={{ uri: end }} cachePolicy="memory-disk" contentFit="cover" style={img} />
      </Animated.View>
    </View>
  )
}

/**
 * Exercise picture area. Two frames → an alternating loop (or side by side when Reduce Motion is on);
 * one frame (custom photo) → still; none → icon tile.
 */
export function ExerciseFrames({ frames, cardio }: { frames: string[]; cardio?: boolean }) {
  const reduce = useReducedMotion()
  if (frames.length >= 2) {
    if (reduce) {
      return (
        <View style={{ flexDirection: 'row', gap: space(3) }}>
          <Frame uri={frames[0]} label="Start" />
          <Frame uri={frames[1]} label="Finish" />
        </View>
      )
    }
    return <Loop start={frames[0]} end={frames[1]} />
  }
  if (frames.length === 1) {
    return <Image source={{ uri: frames[0] }} cachePolicy="memory-disk" contentFit="cover" accessibilityIgnoresInvertColors style={{ width: '100%', aspectRatio: 4 / 3, borderRadius: radius.xl, backgroundColor: colors.accentDim }} />
  }
  return (
    <View style={{ width: '100%', aspectRatio: 16 / 9, borderRadius: radius.xl, backgroundColor: colors.accentDim, alignItems: 'center', justifyContent: 'center' }}>
      <Ionicons name={cardio ? 'heart-outline' : 'barbell-outline'} size={44} color={colors.accent} />
    </View>
  )
}
