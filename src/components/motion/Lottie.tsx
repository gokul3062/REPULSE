import LottieView from 'lottie-react-native'
import { type StyleProp, View, type ViewStyle } from 'react-native'

/** Bundled animations (assets/lottie, see CREDITS.md). JSON objects play on web via dotLottie and natively via Lottie. */
const ANIMATIONS = {
  streak: require('@/assets/lottie/streak.json'),
  success: require('@/assets/lottie/success.json'),
  trophy: require('@/assets/lottie/trophy.json'),
  empty: require('@/assets/lottie/empty.json'),
} as const

export type LottieName = keyof typeof ANIMATIONS

export function Lottie({ name, size, width, height, loop = true, autoPlay = true, style }: { name: LottieName; size?: number; width?: number; height?: number; loop?: boolean; autoPlay?: boolean; style?: StyleProp<ViewStyle> }) {
  // Fixed, non-shrinking box: on web the dotLottie canvas otherwise grows to its intrinsic size and squeezes siblings.
  const w = width ?? size
  const h = height ?? size
  return (
    <View style={[{ width: w, height: h, flexShrink: 0, overflow: 'hidden' }, style]}>
      <LottieView source={ANIMATIONS[name]} autoPlay={autoPlay} loop={loop} resizeMode="contain" style={{ width: '100%', height: '100%' }} />
    </View>
  )
}
