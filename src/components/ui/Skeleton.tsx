import { useEffect } from 'react'
import { View, type DimensionValue } from 'react-native'
import Animated, { useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated'
import { colors, radius, space } from '@/theme'

/** Pulsing placeholder block – shows the shape of content while it loads. */
export function Skeleton({ width = '100%', height = 16, r = radius.sm }: { width?: DimensionValue; height?: DimensionValue; r?: number }) {
  const o = useSharedValue(0.45)
  useEffect(() => {
    o.set(withRepeat(withTiming(0.9, { duration: 800 }), -1, true))
  }, [o])
  const style = useAnimatedStyle(() => ({ opacity: o.value }))
  return <Animated.View style={[{ width, height, borderRadius: r, backgroundColor: colors.surface2 }, style]} />
}

/** Placeholder matching a feed post (avatar row + photo + stats). */
export function PostSkeleton() {
  return (
    <View style={{ borderRadius: radius.lg, borderWidth: 1, borderColor: 'transparent', backgroundColor: colors.surface, overflow: 'hidden' }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(3), padding: space(3) }}>
        <Skeleton width={36} height={36} r={18} />
        <View style={{ flex: 1, gap: space(1.5) }}>
          <Skeleton width="40%" height={12} />
          <Skeleton width="25%" height={10} />
        </View>
      </View>
      <Skeleton height={260} r={0} />
      <View style={{ padding: space(3), gap: space(2) }}>
        <Skeleton width="60%" height={12} />
      </View>
    </View>
  )
}
