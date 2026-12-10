import LottieView from 'lottie-react-native'
import type { StyleProp, ViewStyle } from 'react-native'

/** Bundled animations (assets/lottie, see CREDITS.md). JSON objects play on web via dotLottie and natively via Lottie. */
const ANIMATIONS = {
  streak: require('@/assets/lottie/streak.json'),
  success: require('@/assets/lottie/success.json'),
  trophy: require('@/assets/lottie/trophy.json'),
  empty: require('@/assets/lottie/empty.json'),
} as const

export type LottieName = keyof typeof ANIMATIONS

export function Lottie({ name, size, width, height, loop = true, autoPlay = true, style }: { name: LottieName; size?: number; width?: number; height?: number; loop?: boolean; autoPlay?: boolean; style?: StyleProp<ViewStyle> }) {
  return <LottieView source={ANIMATIONS[name]} autoPlay={autoPlay} loop={loop} resizeMode="contain" style={[{ width: width ?? size, height: height ?? size }, style]} />
}
