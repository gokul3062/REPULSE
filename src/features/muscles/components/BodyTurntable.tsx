import { useEffect, useState } from 'react'
import { PanResponder, StyleSheet, View } from 'react-native'
import Animated, { Easing, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated'
import Svg, { Defs, Ellipse, RadialGradient, Rect, Stop } from 'react-native-svg'
import { Text } from '@/components/ui'
import { haptics } from '@/lib/haptics'
import { hues } from '@/theme'
import { MUSCLE_IDLE } from '../data'
import type { Muscle } from '../types'
import { BACK, FRONT, type BodyFigure } from './bodyPaths'
import { Figure, SINGLE_VB } from './BodyMap'

const RATIO = SINGLE_VB.w / SINGLE_VB.h
/** Secondary muscles: a muted coral (hex – the fill animates between colours). */
const SECONDARY = '#7A4F45'

function Side({ figure, colorFor, highlight, height }: { figure: BodyFigure; colorFor: (m: Muscle) => string; highlight: Muscle | null; height: number }) {
  return (
    <Svg width={height * RATIO} height={height} viewBox={`${SINGLE_VB.x} ${SINGLE_VB.y} ${SINGLE_VB.w} ${SINGLE_VB.h}`}>
      <Figure figure={figure} dx={0} colorFor={colorFor} selected={highlight} />
    </Svg>
  )
}

/**
 * The muscle "hero": one big figure on a soft glow, the chosen muscle lit (coral) and everything else quiet.
 * Drag sideways to rotate (front ↔ back, a real 3D turn), tap to flip. On open it spins once and settles on the side
 * where the muscle lives. Built on PanResponder so it also works inside Modals and on web.
 */
export function BodyTurntable({ muscle, secondary = [], height = 260, hue = hues.training }: { muscle: Muscle | Muscle[]; secondary?: Muscle[]; height?: number; hue?: string }) {
  const primary = Array.isArray(muscle) ? muscle : [muscle]
  const onFront = primary.some((m) => !!FRONT.muscles[m]) || !primary.some((m) => !!BACK.muscles[m])
  const home = onFront ? 0 : 180
  const rot = useSharedValue(home - 360)
  const base = useSharedValue(home) // angle at the start of the current drag
  const [side, setSide] = useState<'front' | 'back'>(onFront ? 'front' : 'back')

  // Intro spin: one full turn that lands on the muscle's side.
  useEffect(() => {
    rot.set(home - 360)
    rot.set(withTiming(home, { duration: 1100, easing: Easing.out(Easing.cubic) }))
    base.set(home)
  }, [home, rot, base])

  const [pan] = useState(() => {
    const snapTo = (deg: number) => {
      const target = Math.round(deg / 180) * 180
      rot.set(withSpring(target, { damping: 16, stiffness: 120 }))
      base.set(target)
      setSide(((target % 360) + 360) % 360 === 0 ? 'front' : 'back')
    }
    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (_e, g) => Math.abs(g.dx) > 4,
      onPanResponderTerminationRequest: () => false,
      onPanResponderMove: (_e, g) => {
        rot.set(base.get() + g.dx * 0.8)
      },
      onPanResponderRelease: (_e, g) => {
        haptics.tap()
        if (Math.abs(g.dx) < 6) {
          snapTo(base.get() + 180) // tap = flip
          return
        }
        // a drag past ~60° commits to the other side
        const moved = g.dx * 0.8
        snapTo(base.get() + (Math.abs(moved) > 60 ? Math.sign(moved) * 180 : 0))
      },
    })
  })

  const colorFor = (m: Muscle) => (primary.includes(m) ? hue : secondary.includes(m) ? SECONDARY : MUSCLE_IDLE)
  const frontStyle = useAnimatedStyle(() => ({ transform: [{ perspective: 900 }, { rotateY: `${rot.get()}deg` }] }))
  const backStyle = useAnimatedStyle(() => ({ transform: [{ perspective: 900 }, { rotateY: `${rot.get() + 180}deg` }] }))
  const w = height * RATIO

  return (
    <View style={{ alignItems: 'center', gap: 6 }}>
      <View {...pan.panHandlers} accessibilityRole="adjustable" accessibilityLabel={`Body, ${side} view. Swipe or tap to rotate`} style={{ width: Math.max(w * 1.8, 200), height: height + 24, alignItems: 'center', justifyContent: 'center' }}>
        {/* glow + floor shadow */}
        <Svg width="100%" height="100%" style={StyleSheet.absoluteFill} pointerEvents="none">
          <Defs>
            <RadialGradient id="tt-glow" cx="50%" cy="45%" rx="50%" ry="50%">
              <Stop offset="0" stopColor={hue} stopOpacity={0.18} />
              <Stop offset="1" stopColor={hue} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Rect x="0" y="0" width="100%" height="100%" fill="url(#tt-glow)" />
          <Ellipse cx="50%" cy={height + 12} rx={w * 0.42} ry={7} fill="#000000" opacity={0.35} />
        </Svg>
        <Animated.View style={[{ position: 'absolute', backfaceVisibility: 'hidden' }, frontStyle]}>
          <Side figure={FRONT} colorFor={colorFor} highlight={primary.length === 1 ? primary[0] : null} height={height} />
        </Animated.View>
        <Animated.View style={[{ position: 'absolute', backfaceVisibility: 'hidden' }, backStyle]}>
          <Side figure={BACK} colorFor={colorFor} highlight={primary.length === 1 ? primary[0] : null} height={height} />
        </Animated.View>
      </View>
      <Text variant="label" tone="faint">{side === 'front' ? 'Front' : 'Back'} · swipe to rotate</Text>
    </View>
  )
}
