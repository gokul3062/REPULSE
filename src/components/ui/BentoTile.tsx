import { LinearGradient } from 'expo-linear-gradient'
import { cloneElement, isValidElement, type ReactElement, type ReactNode } from 'react'
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native'
import { haptics } from '@/lib/haptics'
import { colors, hueAlpha, hues, radius, space, type Tint } from '@/theme'
import { AnimatedNumber } from './AnimatedNumber'
import { Text } from './Text'

/** Each tile colour maps onto a metric hue, so tiles speak the same colour language as the rest of the app. */
const TILE_HUE: Record<Tint, string> = { peach: hues.training, amber: hues.missions, mint: hues.steps, sky: hues.squad, coral: hues.rose }

/** Recolour an icon element (Ionicons) passed by the caller to the tile's hue. */
const tinted = (node: ReactNode, color: string) => (isValidElement(node) ? cloneElement(node as ReactElement<{ color?: string }>, { color }) : node)

/**
 * KPI tile: a dark card washed with a soft diagonal gradient of its hue, the icon in a hue chip, a big white
 * number and a muted caption. Lay them out two per row (`flexBasis: '45%'` via the default style) for a 2×2 grid.
 */
export function BentoTile({
  tint,
  icon,
  value,
  display,
  format,
  label,
  corner,
  onPress,
  accessibilityLabel,
  style,
}: {
  tint: Tint
  /** Ionicons name rendered by the caller, coloured `onTint`. */
  icon?: ReactNode
  /** Animated when a number; `display` overrides the text (e.g. "+1.2"). */
  value?: number
  display?: string
  format?: (n: number) => string
  label: string
  /** Small element top-right (e.g. a freeze counter). */
  corner?: ReactNode
  onPress?: () => void
  accessibilityLabel?: string
  style?: StyleProp<ViewStyle>
}) {
  const hue = TILE_HUE[tint]
  const body = (
    <>
      <LinearGradient colors={[hueAlpha(hue, 0.3), hueAlpha(hue, 0.05)]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} pointerEvents="none" />
      <View style={{ minHeight: 30, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        {icon ? <View style={{ width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: hueAlpha(hue, 0.18) }}>{tinted(icon, hue)}</View> : <View />}
        {tinted(corner, hue)}
      </View>
      {display != null ? (
        <Text variant="number" numberOfLines={1} style={{ fontVariant: ['tabular-nums'], marginTop: space(1) }}>{display}</Text>
      ) : (
        <AnimatedNumber value={value ?? 0} format={format} style={{ color: colors.text, marginTop: space(1) }} />
      )}
      <Text variant="caption" tone="muted" numberOfLines={1}>{label}</Text>
    </>
  )
  const box: StyleProp<ViewStyle> = [{ flexGrow: 1, flexBasis: '45%', minWidth: 0, gap: space(1), padding: space(3.5), borderRadius: radius.lg, overflow: 'hidden', backgroundColor: colors.surface, borderWidth: 1, borderColor: hueAlpha(hue, 0.18) }, style]
  if (!onPress) return <View style={box}>{body}</View>
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={() => {
        haptics.tap()
        onPress()
      }}
      style={({ pressed }) => [box, pressed && { opacity: 0.85 }]}
    >
      {body}
    </Pressable>
  )
}
