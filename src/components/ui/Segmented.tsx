import { Pressable, ScrollView, StyleSheet, View } from 'react-native'
import { haptics } from '@/lib/haptics'
import { colors, radius, space } from '@/theme'
import { Text } from './Text'

type Option<T extends string> = { value: T; label: string }

/**
 * Segmented control. Short labels (≤ 5 options, ≤ 12 chars each, ≤ 34 chars together) share the width equally;
 * anything longer (e.g. a list of squad names) becomes a horizontally scrolling pill row so labels never wrap
 * or squash. When the pills are narrower than the bar they still stretch to fill it — no dead space at the end.
 */
export function Segmented<T extends string>({ options, value, onChange }: { options: Option<T>[]; value: T; onChange: (v: T) => void }) {
  const scrolling = options.length > 5 || options.some((o) => o.label.length > 12) || options.reduce((n, o) => n + o.label.length, 0) > 34

  const item = (o: Option<T>) => {
    const active = o.value === value
    return (
      <Pressable
        key={o.value}
        accessibilityRole="tab"
        accessibilityState={{ selected: active }}
        accessibilityLabel={o.label}
        onPress={() => {
          haptics.tap()
          onChange(o.value)
        }}
        style={[scrolling ? styles.pill : styles.item, active && styles.active]}
      >
        <Text variant="captionStrong" tone={active ? 'onAccent' : 'muted'} numberOfLines={1}>
          {o.label}
        </Text>
      </Pressable>
    )
  }

  if (scrolling) {
    return (
      <View style={styles.wrapScroll}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.scrollRow}>
          {options.map(item)}
        </ScrollView>
      </View>
    )
  }
  return <View style={styles.wrap}>{options.map(item)}</View>
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', backgroundColor: colors.surface, borderRadius: radius.md, padding: 4, borderWidth: 1, borderColor: colors.border },
  wrapScroll: { backgroundColor: colors.surface, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, overflow: 'hidden' },
  scrollRow: { padding: 4, gap: 4, flexGrow: 1 },
  item: { flex: 1, minWidth: 0, paddingVertical: space(2.5), paddingHorizontal: space(2), borderRadius: radius.sm, alignItems: 'center' },
  pill: { flexGrow: 1, paddingVertical: space(2.5), paddingHorizontal: space(4), borderRadius: radius.sm, alignItems: 'center', maxWidth: 220 },
  active: { backgroundColor: colors.accent },
})
