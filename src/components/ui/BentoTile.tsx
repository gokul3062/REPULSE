import type { ReactNode } from 'react'
import { Pressable, View, type StyleProp, type ViewStyle } from 'react-native'
import { haptics } from '@/lib/haptics'
import { onTint, radius, space, tints, type Tint } from '@/theme'
import { AnimatedNumber } from './AnimatedNumber'
import { Text } from './Text'

/**
 * Colourful "bento" KPI tile: pastel fill, dark text, a small icon top-left, a big number and a one-line caption.
 * Lay them out two per row (`flexBasis: '45%'` via the default style) so they form a 2×2 grid.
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
  const body = (
    <>
      <View style={{ minHeight: 24, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        {icon ?? <View />}
        {corner}
      </View>
      {display != null ? (
        <Text variant="number" tone="onTint" numberOfLines={1} style={{ fontVariant: ['tabular-nums'] }}>{display}</Text>
      ) : (
        <AnimatedNumber value={value ?? 0} format={format} style={{ color: onTint }} />
      )}
      <Text variant="caption" tone="onTintMuted" numberOfLines={1}>{label}</Text>
    </>
  )
  const box: StyleProp<ViewStyle> = [{ flexGrow: 1, flexBasis: '45%', minWidth: 0, gap: space(1), padding: space(3), borderRadius: radius.lg, backgroundColor: tints[tint] }, style]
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
