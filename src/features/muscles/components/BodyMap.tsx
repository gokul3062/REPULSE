import { memo, useEffect, useState } from 'react'
import { Platform, View } from 'react-native'
import Animated, { Easing, interpolateColor, useAnimatedProps, useSharedValue, withTiming } from 'react-native-reanimated'
import Svg, { G, Path } from 'react-native-svg'
import { Text } from '@/components/ui'
import { haptics } from '@/lib/haptics'
import { colors, space } from '@/theme'
import { MUSCLE_IDLE, rampColor } from '../data'
import type { Muscle, MuscleMode } from '../types'
import { BACK, FRONT, type BodyFigure } from './bodyPaths'

const AnimatedPath = Animated.createAnimatedComponent(Path)

/** The two figures share one viewBox: front at x 0, back shifted right. Cropped to the drawn area. */
const BACK_DX = 84
const VB = { x: 10, y: 1, w: BACK_DX + 80, h: 204 }
export const BODY_MAP_RATIO = VB.w / VB.h
/** One figure on its own (front or back, both drawn at dx 0). */
export const SINGLE_VB = { x: 10, y: 1, w: 80, h: 204 }

const SILHOUETTE = colors.silhouette
const CONTOUR = colors.contour

/** One muscle plate. Fill colour animates whenever `color` changes. */
const MusclePath = memo(function MusclePath({
  d,
  color,
  selected,
  dimmed,
  onPress,
}: {
  d: string
  color: string
  selected: boolean
  dimmed: boolean
  onPress?: () => void
}) {
  const from = useSharedValue(color)
  const to = useSharedValue(color)
  const progress = useSharedValue(1)

  useEffect(() => {
    if (to.get() === color) return
    // Start from wherever the current animation is, so quick mode switches never jump.
    from.set(interpolateColor(progress.get(), [0, 1], [from.get(), to.get()]) as string)
    to.set(color)
    progress.set(0)
    progress.set(withTiming(1, { duration: 520, easing: Easing.out(Easing.cubic) }))
  }, [color, from, to, progress])

  const animatedProps = useAnimatedProps(() => ({
    fill: interpolateColor(progress.get(), [0, 1], [from.get(), to.get()]) as string,
  }))

  // On web, Reanimated's wrapper forwards RN responder props (onStartShouldSetResponder…) onto the DOM <path>,
  // which React rejects. Plain react-native-svg paths map onPress to a click handler there, so use one on web
  // (CSS transitions are not needed — colour changes still re-render instantly).
  if (Platform.OS === 'web') {
    return (
      <Path
        d={d}
        fill={color}
        opacity={dimmed ? 0.4 : 1}
        stroke={selected ? colors.text : 'none'}
        strokeWidth={selected ? 0.9 : 0}
        strokeLinejoin="round"
        // DOM click instead of onPress: react-native-svg's web onPress also leaks responder props onto <path>.
        {...({ onClick: onPress, style: onPress ? { cursor: 'pointer' } : undefined } as object)}
      />
    )
  }

  return (
    <AnimatedPath
      d={d}
      animatedProps={animatedProps}
      opacity={dimmed ? 0.4 : 1}
      stroke={selected ? colors.text : 'none'}
      strokeWidth={selected ? 0.9 : 0}
      strokeLinejoin="round"
      onPress={onPress}
    />
  )
})

export function Figure({
  figure,
  dx,
  colorFor,
  selected,
  onPress,
}: {
  figure: BodyFigure
  dx: number
  colorFor: (m: Muscle) => string
  selected: Muscle | null
  onPress?: (m: Muscle) => void
}) {
  return (
    <G transform={`translate(${dx} 0)`}>
      {figure.base.map((d, i) => (
        <Path key={`b${i}`} d={d} fill={SILHOUETTE} />
      ))}
      {(Object.entries(figure.muscles) as [Muscle, string][]).map(([m, d]) => (
        <MusclePath
          key={m}
          d={d}
          color={colorFor(m)}
          selected={selected === m}
          dimmed={selected !== null && selected !== m}
          onPress={onPress ? () => onPress(m) : undefined}
        />
      ))}
      {figure.lines.map((d, i) => (
        <Path key={`l${i}`} d={d} fill="none" stroke={CONTOUR} strokeWidth={0.6} strokeLinecap="round" />
      ))}
    </G>
  )
}

/**
 * Front + back body map. `values` are 0–1 per muscle; `mode` picks the colour ramp (grey → coral for volume and
 * last trained, red → amber → green for recovery). `size` is the height in px. Tapping a muscle highlights it
 * (haptic) and calls `onPressMuscle`; pass `selected` to control the highlight from outside.
 */
export function BodyMap({
  values,
  mode,
  size = 320,
  onPressMuscle,
  selected,
  showLabels = true,
}: {
  values: Partial<Record<Muscle, number>>
  mode: MuscleMode
  size?: number
  onPressMuscle?: (m: Muscle) => void
  selected?: Muscle | null
  showLabels?: boolean
}) {
  const [own, setOwn] = useState<Muscle | null>(null)
  const active = selected === undefined ? own : selected
  const width = size * BODY_MAP_RATIO

  const colorFor = (m: Muscle) => {
    const v = values[m]
    return v === undefined ? MUSCLE_IDLE : rampColor(mode, v)
  }

  const press = (m: Muscle) => {
    haptics.tap()
    setOwn((cur) => (cur === m ? null : m))
    onPressMuscle?.(m)
  }

  return (
    <View style={{ width, alignSelf: 'center', gap: space(1) }}>
      <Svg width={width} height={size} viewBox={`${VB.x} ${VB.y} ${VB.w} ${VB.h}`}>
        <Figure figure={FRONT} dx={0} colorFor={colorFor} selected={active} onPress={press} />
        <Figure figure={BACK} dx={BACK_DX} colorFor={colorFor} selected={active} onPress={press} />
      </Svg>
      {showLabels && (
        <View style={{ flexDirection: 'row' }}>
          <Text variant="label" tone="faint" style={{ flex: 1, textAlign: 'center' }}>Front</Text>
          <Text variant="label" tone="faint" style={{ flex: 1, textAlign: 'center' }}>Back</Text>
        </View>
      )}
    </View>
  )
}
