import { StyleSheet, View, type ViewProps } from 'react-native'
import { colors, radius, space } from '@/theme'

/**
 * Surface card. Separation comes from fill contrast (surface on bg), not outlines: the 1px border is transparent by
 * default so callers can still colour it (warnings, selected states) without the layout shifting.
 */
export function Card({ style, accent, ...rest }: ViewProps & { accent?: boolean }) {
  return <View {...rest} style={[styles.card, accent && styles.accent, style]} />
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: 'transparent', padding: space(4.5) },
  accent: { borderColor: colors.accentBorder, backgroundColor: colors.accentSurface },
})
