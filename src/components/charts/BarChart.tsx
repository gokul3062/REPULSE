import { useEffect, useState } from 'react'
import { Pressable, StyleSheet, View, type LayoutChangeEvent } from 'react-native'
import Animated, { Easing, useAnimatedProps, useSharedValue, withDelay, withTiming } from 'react-native-reanimated'
import Svg, { Line, Rect } from 'react-native-svg'
import { Text } from '@/components/ui'
import { haptics } from '@/lib/haptics'
import { accentAlpha, colors, radius, space } from '@/theme'

const AnimatedRect = Animated.createAnimatedComponent(Rect)

export interface BarDatum {
  key: string
  value: number
  /** Axis label under the bar ('' or undefined = no label). */
  label?: string
}

interface Props {
  data: BarDatum[]
  height?: number
  /** Optional dashed goal line (same units as value). */
  goal?: number
  goalLabel?: string
  color?: string
  /** Per-bar colour (e.g. dim the days under goal). */
  colorFor?: (d: BarDatum) => string
  /** Short value for the axis (e.g. 12k). */
  formatValue?: (v: number) => string
  /** Text shown when a bar is tapped. */
  formatTooltip?: (d: BarDatum) => string
  /** Key of the one bar drawn in the accent with a soft glow (e.g. today). Defaults to the best bar. */
  highlightKey?: string
}

/**
 * Animated bar chart (SVG pill bars grow from the baseline, staggered). Every bar is muted grey except ONE highlighted
 * bar (today, or the best one) in the accent with a soft glow – the eye goes straight to it. Tap a bar for its value.
 */
export function BarChart({ data, height = 160, goal, goalLabel, color = colors.accent, colorFor, formatValue = (v) => String(Math.round(v)), formatTooltip, highlightKey }: Props) {
  const [width, setWidth] = useState(0)
  const [selected, setSelected] = useState<string | null>(null)
  const onLayout = (e: LayoutChangeEvent) => setWidth(Math.round(e.nativeEvent.layout.width))

  const max = niceMax(Math.max(goal ?? 0, ...data.map((d) => d.value), 1))
  const n = Math.max(1, data.length)
  const slot = width / n
  const barW = Math.max(2, Math.min(28, slot * (n > 20 ? 0.7 : 0.58)))
  const r = barW / 2
  const y = (v: number) => height - (v / max) * height
  const sel = data.find((d) => d.key === selected)
  const best = data.reduce<BarDatum | null>((b, d) => (d.value > 0 && (!b || d.value > b.value) ? d : b), null)
  const hi = highlightKey ?? best?.key
  const fill = (d: BarDatum) => (selected ? (d.key === selected ? colors.accent2 : colors.surface3) : (colorFor?.(d) ?? (d.key === hi ? color : colors.surface3)))

  return (
    <View style={{ gap: space(2) }}>
      <View style={styles.tooltipRow}>
        {sel ? (
          <View style={styles.tooltip}>
            <Text variant="captionStrong">{formatTooltip ? formatTooltip(sel) : formatValue(sel.value)}</Text>
          </View>
        ) : (
          <Text variant="caption" tone="faint">Tap a bar for details</Text>
        )}
        <Text variant="caption" tone="faint">{formatValue(max)}</Text>
      </View>
      <View onLayout={onLayout} style={{ height }}>
        {width > 0 && (
          <Svg width={width} height={height}>
            <Line x1={0} x2={width} y1={0.5} y2={0.5} stroke={colors.border} strokeDasharray="2 4" />
            <Line x1={0} x2={width} y1={height / 2} y2={height / 2} stroke={colors.border} strokeDasharray="2 4" />
            <Line x1={0} x2={width} y1={height - 0.5} y2={height - 0.5} stroke={colors.surface3} />
            {data.map((d, i) => (
              <Bar
                key={d.key}
                x={i * slot + (slot - barW) / 2}
                w={barW}
                r={r}
                h={(Math.max(0, d.value) / max) * height}
                chartH={height}
                delay={Math.min(i * (n > 20 ? 12 : 40), 500)}
                color={fill(d)}
                glow={!selected && d.key === hi && d.value > 0}
              />
            ))}
            {goal != null && goal > 0 && <Line x1={0} x2={width} y1={y(goal)} y2={y(goal)} stroke={colors.accent2} strokeWidth={1.5} strokeDasharray="6 5" />}
          </Svg>
        )}
        {goal != null && goal > 0 && goalLabel && width > 0 && (
          <View pointerEvents="none" style={[styles.goalLabel, { top: Math.max(0, y(goal) - 20) }]}>
            <Text variant="label" tone="accent">{goalLabel}</Text>
          </View>
        )}
        <View style={StyleSheet.absoluteFill}>
          <View style={{ flex: 1, flexDirection: 'row' }}>
            {data.map((d) => (
              <Pressable
                key={d.key}
                accessibilityLabel={formatTooltip ? formatTooltip(d) : `${d.label ?? d.key}: ${formatValue(d.value)}`}
                style={{ flex: 1 }}
                onPress={() => {
                  haptics.tap()
                  setSelected((s) => (s === d.key ? null : d.key))
                }}
              />
            ))}
          </View>
        </View>
      </View>
      <View style={{ height: 16 }}>
        {width > 0 &&
          data.map((d, i) =>
            d.label ? (
              <Text key={d.key} variant="label" tone={d.key === hi ? 'accent' : 'faint'} numberOfLines={1} style={[styles.axisLabel, { left: i * slot + slot / 2 - 24 }]}>
                {d.label}
              </Text>
            ) : null,
          )}
      </View>
    </View>
  )
}

function Bar({ x, w, h, r, chartH, delay, color, glow }: { x: number; w: number; h: number; r: number; chartH: number; delay: number; color: string; glow: boolean }) {
  const p = useSharedValue(0)
  useEffect(() => {
    p.set(withDelay(delay, withTiming(h, { duration: 650, easing: Easing.out(Easing.cubic) })))
  }, [h, delay, p])
  const animatedProps = useAnimatedProps(() => ({ y: chartH - p.value, height: p.value }))
  // Soft glow: a wider, translucent pill behind the highlighted bar (cheap on every platform, no SVG filters).
  const glowProps = useAnimatedProps(() => ({ y: Math.max(0, chartH - p.value - 4), height: p.value > 0 ? p.value + 4 : 0 }))
  return (
    <>
      {glow && <AnimatedRect x={x - 4} width={w + 8} rx={r + 4} fill={accentAlpha(0.22)} animatedProps={glowProps} />}
      <AnimatedRect x={x} width={w} rx={r} fill={color} animatedProps={animatedProps} />
    </>
  )
}

/** Rounds the axis maximum up to a friendly number (1, 2, 2.5, 5 × 10^n). */
export function niceMax(v: number) {
  const exp = Math.pow(10, Math.floor(Math.log10(v)))
  const f = v / exp
  const nice = f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10
  return nice * exp
}

const styles = StyleSheet.create({
  tooltipRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 26 },
  tooltip: { backgroundColor: colors.surface2, borderRadius: radius.pill, paddingHorizontal: space(3), paddingVertical: space(1) },
  goalLabel: { position: 'absolute', right: 0, backgroundColor: colors.surface, paddingHorizontal: space(1.5), borderRadius: radius.sm },
  axisLabel: { position: 'absolute', width: 48, textAlign: 'center', letterSpacing: 0.4 },
})
