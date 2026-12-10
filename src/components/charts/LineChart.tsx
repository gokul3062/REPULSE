import { useEffect, useId, useState } from 'react'
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native'
import Animated, { Easing, useAnimatedProps, useSharedValue, withDelay, withTiming } from 'react-native-reanimated'
import Svg, { Circle, Defs, Line, LinearGradient, Path, Stop } from 'react-native-svg'
import { Text } from '@/components/ui'
import { colors, radius, space } from '@/theme'

const AnimatedPath = Animated.createAnimatedComponent(Path)

export interface LinePoint {
  /** Any increasing number, usually a timestamp (ms). */
  x: number
  y: number
}

interface Props {
  points: LinePoint[]
  height?: number
  color?: string
  formatY?: (v: number) => string
  /** Fixed x range (e.g. the last 30 days) so sparse data keeps its place in time. */
  xDomain?: [number, number]
  /** Optional dashed goal line. */
  goal?: number | null
  goalLabel?: string
  /** Axis captions under the chart (left / right). */
  startLabel?: string
  endLabel?: string
}

const PAD_X = 6
const PAD_Y = 10

/** Trend line (SVG path) that draws itself in, with a soft gradient fill and the latest point marked. */
export function LineChart({ points, height = 160, color = colors.accent, formatY = (v) => String(Math.round(v)), xDomain, goal, goalLabel, startLabel, endLabel }: Props) {
  const [width, setWidth] = useState(0)
  const gradientId = `lineFill${useId().replace(/[^a-zA-Z0-9]/g, '')}`
  const onLayout = (e: LayoutChangeEvent) => setWidth(Math.round(e.nativeEvent.layout.width))

  const sorted = [...points].sort((a, b) => a.x - b.x)
  const ys = sorted.map((p) => p.y).concat(goal != null ? [goal] : [])
  let lo = ys.length ? Math.min(...ys) : 0
  let hi = ys.length ? Math.max(...ys) : 1
  const padY = Math.max((hi - lo) * 0.15, hi === lo ? 1 : 0)
  lo -= padY
  hi += padY
  const x0 = xDomain?.[0] ?? sorted[0]?.x ?? 0
  const x1 = xDomain?.[1] ?? sorted[sorted.length - 1]?.x ?? 1
  const sx = (x: number) => PAD_X + (x1 === x0 ? 0.5 : (x - x0) / (x1 - x0)) * (width - PAD_X * 2)
  const sy = (y: number) => PAD_Y + (1 - (y - lo) / (hi - lo)) * (height - PAD_Y * 2)

  const xy = sorted.map((p) => [sx(p.x), sy(p.y)] as const)
  const line = xy.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ')
  const area = xy.length > 1 ? `${line} L${xy[xy.length - 1][0].toFixed(1)},${height} L${xy[0][0].toFixed(1)},${height} Z` : ''
  let length = 0
  for (let i = 1; i < xy.length; i++) length += Math.hypot(xy[i][0] - xy[i - 1][0], xy[i][1] - xy[i - 1][1])
  const last = xy[xy.length - 1]
  const key = `${width}-${line}`

  return (
    <View style={{ gap: space(1.5) }}>
      <View onLayout={onLayout} style={{ height }}>
        {width > 0 && (
          <Svg width={width} height={height}>
            <Defs>
              <LinearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={color} stopOpacity={0.28} />
                <Stop offset="1" stopColor={color} stopOpacity={0} />
              </LinearGradient>
            </Defs>
            <Line x1={0} x2={width} y1={PAD_Y} y2={PAD_Y} stroke={colors.border} strokeDasharray="2 4" />
            <Line x1={0} x2={width} y1={height - PAD_Y} y2={height - PAD_Y} stroke={colors.border} strokeDasharray="2 4" />
            {goal != null && <Line x1={0} x2={width} y1={sy(goal)} y2={sy(goal)} stroke={colors.accent2} strokeWidth={1.5} strokeDasharray="6 5" />}
            {xy.length > 1 && <DrawnLine key={key} area={area} line={line} length={length} color={color} fill={`url(#${gradientId})`} />}
            {last && <Circle cx={last[0]} cy={last[1]} r={9} fill={color} opacity={0.2} />}
            {last && <Circle cx={last[0]} cy={last[1]} r={4.5} fill={color} stroke={colors.surface} strokeWidth={2} />}
          </Svg>
        )}
        {ys.length > 0 && (
          <>
            <Text variant="caption" tone="faint" style={[styles.yLabel, { top: 0 }]}>{formatY(hi - padY)}</Text>
            <Text variant="caption" tone="faint" style={[styles.yLabel, { bottom: 0 }]}>{formatY(lo + padY)}</Text>
          </>
        )}
        {goal != null && goalLabel && width > 0 && (
          <View pointerEvents="none" style={[styles.goalLabel, { top: Math.max(0, Math.min(height - 18, sy(goal) - 20)) }]}>
            <Text variant="label" tone="accent">{goalLabel}</Text>
          </View>
        )}
      </View>
      {(startLabel || endLabel) && (
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <Text variant="label" tone="faint">{startLabel}</Text>
          <Text variant="label" tone="faint">{endLabel}</Text>
        </View>
      )}
    </View>
  )
}

function DrawnLine({ area, line, length, color, fill: fillUrl }: { area: string; line: string; length: number; color: string; fill: string }) {
  const draw = useSharedValue(0)
  const fill = useSharedValue(0)
  useEffect(() => {
    draw.set(withTiming(1, { duration: 900, easing: Easing.out(Easing.cubic) }))
    fill.set(withDelay(350, withTiming(1, { duration: 600 })))
  }, [draw, fill])
  const lineProps = useAnimatedProps(() => ({ strokeDashoffset: length * (1 - draw.value) }))
  const areaProps = useAnimatedProps(() => ({ opacity: fill.value }))
  return (
    <>
      <AnimatedPath d={area} fill={fillUrl} animatedProps={areaProps} />
      <AnimatedPath d={line} stroke={color} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" fill="none" strokeDasharray={`${length} ${length}`} animatedProps={lineProps} />
    </>
  )
}

const styles = StyleSheet.create({
  yLabel: { position: 'absolute', left: 0, backgroundColor: 'transparent' },
  goalLabel: { position: 'absolute', right: 0, backgroundColor: colors.surface, paddingHorizontal: space(1.5), borderRadius: radius.sm },
})
