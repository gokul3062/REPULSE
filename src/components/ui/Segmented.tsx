import { Pressable, StyleSheet, View } from 'react-native'
import { haptics } from '@/lib/haptics'
import { colors, radius, space } from '@/theme'
import { Text } from './Text'

export function Segmented<T extends string>({ options, value, onChange }: { options: { value: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  return (
    <View style={styles.wrap}>
      {options.map((o) => {
        const active = o.value === value
        return (
          <Pressable
            key={o.value}
            onPress={() => {
              haptics.tap()
              onChange(o.value)
            }}
            style={[styles.item, active && styles.active]}
          >
            <Text variant="caption" tone={active ? 'onAccent' : 'muted'} style={{ fontWeight: '700' }}>{o.label}</Text>
          </Pressable>
        )
      })}
    </View>
  )
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', backgroundColor: colors.surface, borderRadius: radius.md, padding: 4, borderWidth: 1, borderColor: colors.border },
  item: { flex: 1, paddingVertical: space(2.5), borderRadius: radius.sm, alignItems: 'center' },
  active: { backgroundColor: colors.accent },
})
