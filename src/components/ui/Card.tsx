import { StyleSheet, View, type ViewProps } from 'react-native'
import { colors, radius, space } from '@/theme'

export function Card({ style, accent, ...rest }: ViewProps & { accent?: boolean }) {
  return <View {...rest} style={[styles.card, accent && styles.accent, style]} />
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, padding: space(4.5) },
  accent: { borderColor: 'rgba(163, 214, 79, 0.35)', backgroundColor: '#141A0F' },
})
