import type { ReactNode } from 'react'
import Animated, { FadeInDown } from 'react-native-reanimated'

/** Staggered entrance for Home sections (≤ 400 ms each, capped stagger so the page never feels slow). */
export function Reveal({ index, children }: { index: number; children: ReactNode }) {
  return <Animated.View entering={FadeInDown.delay(Math.min(index, 6) * 70).duration(380)}>{children}</Animated.View>
}
