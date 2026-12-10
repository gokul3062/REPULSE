import { useEffect } from 'react'
import { Platform, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native'
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated'
import Svg, { Defs, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg'
import { haptics } from '@/lib/haptics'
import { colors, fonts, hues } from '@/theme'


/** The REPULSE bolt (same outline as assets/brand/logo.svg), normalised to a 0–100 box. */
const BOLT = 'M58.6 13.7 L31.3 56.6 L48.8 56.6 L42 86.3 L70.3 41 L52.2 41 Z'
const LOGO = 132

/** Electric palette – only used by this intro (the app itself stays neutral). */
const ARC = { core: '#FFFFFF', inner: '#BFE6FF', outer: '#5FB4FF' }

/** When the bolt lands (no strike from the top any more – the logo animates on its own). */
const HIT = 180

function Ring({ delay, color, size, width = 2 }: { delay: number; color: string; size: number; width?: number }) {
  const s = useSharedValue(0.3)
  const o = useSharedValue(0)
  useEffect(() => {
    s.set(withDelay(delay, withTiming(2.8, { duration: 950, easing: Easing.out(Easing.cubic) })))
    o.set(withDelay(delay, withSequence(withTiming(0.75, { duration: 60 }), withTiming(0, { duration: 890, easing: Easing.out(Easing.quad) }))))
  }, [delay, s, o])
  const style = useAnimatedStyle(() => ({ opacity: o.get(), transform: [{ scale: s.get() }] }))
  return <Animated.View pointerEvents="none" style={[{ position: 'absolute', width: size, height: size, borderRadius: size / 2, borderWidth: width, borderColor: color }, style]} />
}

function Spark({ angle, delay, color, reach }: { angle: number; delay: number; color: string; reach: number }) {
  const p = useSharedValue(0)
  useEffect(() => {
    p.set(withDelay(delay, withTiming(1, { duration: 620, easing: Easing.out(Easing.cubic) })))
  }, [delay, p])
  const style = useAnimatedStyle(() => {
    const d = 34 + p.get() * reach
    return {
      opacity: p.get() === 0 ? 0 : 1 - p.get(),
      transform: [{ translateX: Math.cos(angle) * d }, { translateY: Math.sin(angle) * d + p.get() * p.get() * 26 }, { rotate: `${angle}rad` }, { scaleX: 1 - p.get() * 0.7 }],
    }
  })
  return <Animated.View pointerEvents="none" style={[{ position: 'absolute', width: 12, height: 2.5, borderRadius: 2, backgroundColor: color }, style]} />
}

const SPARKS = [ARC.core, ARC.inner, ARC.outer, ARC.inner, hues.training, ARC.core, ARC.outer, hues.missions]

/**
 * Launch intro (once per app start, after the static native splash). The REPULSE bolt springs in charged with
 * electric blue (haptic on phones), throws shockwave rings and sparks, cools to its warm coral as the wordmark
 * spreads in – then everything lifts away into the app. ~1.8 s, tap to skip, plain fade under Reduce Motion.
 */
export function IntroSplash({ onDone }: { onDone: () => void }) {
  const { height } = useWindowDimensions()
  const reduce = useReducedMotion()
  const cy = height * 0.44
  const logo = useSharedValue(0)
  const charge = useSharedValue(0) // 1 = electric blue, 0 = brand coral
  const word = useSharedValue(0)
  const exit = useSharedValue(0)

  useEffect(() => {
    const finish = () => onDone()
    if (reduce) {
      logo.set(1)
      word.set(1)
      exit.set(withDelay(700, withTiming(1, { duration: 300 }, (ok) => ok && runOnJS(finish)())))
      return
    }
    logo.set(withDelay(HIT, withSpring(1, { damping: 9, stiffness: 190, mass: 0.7 })))
    charge.set(withDelay(HIT, withSequence(withTiming(1, { duration: 20 }), withDelay(380, withTiming(0, { duration: 650, easing: Easing.inOut(Easing.quad) })))))
    word.set(withDelay(HIT + 380, withTiming(1, { duration: 560, easing: Easing.out(Easing.cubic) })))
    exit.set(withDelay(HIT + 1450, withTiming(1, { duration: 440, easing: Easing.in(Easing.cubic) }, (ok) => ok && runOnJS(finish)())))
    const t = setTimeout(() => {
      if (Platform.OS !== 'web') haptics.success()
    }, HIT)
    return () => clearTimeout(t)
  }, [reduce, onDone, logo, charge, word, exit])

  const logoStyle = useAnimatedStyle(() => ({ opacity: Math.min(1, logo.get() * 1.4), transform: [{ scale: 0.55 + logo.get() * 0.45 }, { rotate: `${(1 - logo.get()) * -10}deg` }] }))
  const electricStyle = useAnimatedStyle(() => ({ opacity: charge.get() }))
  const haloStyle = useAnimatedStyle(() => ({ opacity: 0.25 + charge.get() * 0.55, transform: [{ scale: 1 + charge.get() * 0.25 }] }))
  const wordStyle = useAnimatedStyle(() => ({ opacity: word.get(), letterSpacing: 18 - word.get() * 12, transform: [{ translateY: (1 - word.get()) * 10 }] }))
  const tagStyle = useAnimatedStyle(() => ({ opacity: Math.max(0, word.get() * 1.4 - 0.4) }))
  const rootStyle = useAnimatedStyle(() => ({ opacity: 1 - exit.get(), transform: [{ scale: 1 + exit.get() * 0.08 }] }))


  return (
    <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: colors.bg, zIndex: 1000 }, rootStyle]}>
      <Pressable accessibilityRole="button" accessibilityLabel="Skip intro" onPress={onDone} style={StyleSheet.absoluteFill}>
        {/* impact: rings, sparks, the charged bolt */}
        <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: cy - LOGO / 2, height: LOGO, alignItems: 'center', justifyContent: 'center' }}>
          {!reduce && (
            <>
              <Ring delay={HIT} color={ARC.inner} size={LOGO} width={3} />
              <Ring delay={HIT + 130} color={ARC.outer} size={LOGO} />
              <Ring delay={HIT + 280} color={hues.training} size={LOGO} />
              {Array.from({ length: 16 }, (_, i) => (
                <Spark key={i} angle={(i / 16) * Math.PI * 2 + 0.15} delay={HIT + (i % 4) * 25} color={SPARKS[i % SPARKS.length]} reach={70 + (i % 3) * 30} />
              ))}
            </>
          )}
          <Animated.View style={[{ width: LOGO, height: LOGO }, logoStyle]}>
            <Animated.View style={[StyleSheet.absoluteFill, haloStyle]}>
              <Svg width={LOGO} height={LOGO} viewBox="0 0 100 100">
                <Defs>
                  <RadialGradient id="halo" cx="50%" cy="50%" r="50%">
                    <Stop offset="0" stopColor={ARC.outer} stopOpacity={0.55} />
                    <Stop offset="1" stopColor={ARC.outer} stopOpacity={0} />
                  </RadialGradient>
                </Defs>
                <Rect x="0" y="0" width="100" height="100" fill="url(#halo)" />
              </Svg>
            </Animated.View>
            {/* brand coral bolt underneath… */}
            <Svg width={LOGO} height={LOGO} viewBox="0 0 100 100" style={StyleSheet.absoluteFill}>
              <Defs>
                <LinearGradient id="introCoral" x1="0.2" y1="0" x2="0.8" y2="1">
                  <Stop offset="0" stopColor="#FFE3D9" />
                  <Stop offset="0.45" stopColor={hues.training} />
                  <Stop offset="1" stopColor="#C4654F" />
                </LinearGradient>
              </Defs>
              <Path d={BOLT} fill="url(#introCoral)" />
              <Path d={BOLT} fill="none" stroke="#FFFFFF" strokeOpacity={0.6} strokeWidth={0.8} strokeLinejoin="round" />
            </Svg>
            {/* …and the electric charge on top that cools away */}
            <Animated.View style={[StyleSheet.absoluteFill, electricStyle]}>
              <Svg width={LOGO} height={LOGO} viewBox="0 0 100 100">
                <Defs>
                  <LinearGradient id="introArc" x1="0.2" y1="0" x2="0.8" y2="1">
                    <Stop offset="0" stopColor={ARC.core} />
                    <Stop offset="0.5" stopColor={ARC.inner} />
                    <Stop offset="1" stopColor={ARC.outer} />
                  </LinearGradient>
                </Defs>
                <Path d={BOLT} fill="url(#introArc)" />
                <Path d={BOLT} fill="none" stroke={ARC.core} strokeWidth={1.2} strokeLinejoin="round" />
              </Svg>
            </Animated.View>
          </Animated.View>
        </View>

        {/* wordmark */}
        <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: cy + LOGO / 2 + 18, alignItems: 'center', gap: 6 }}>
          <Animated.Text style={[{ fontFamily: fonts.display, fontSize: 44, lineHeight: 48, color: colors.text }, wordStyle]}>REPULSE</Animated.Text>
          <Animated.Text style={[{ fontFamily: fonts.medium, fontSize: 14, color: colors.muted }, tagStyle]}>Show up for your squad.</Animated.Text>
        </View>

      </Pressable>
    </Animated.View>
  )
}
