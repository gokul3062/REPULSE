import { Pressable, View } from 'react-native'
import { haptics } from '@/lib/haptics'
import { colors, radius, space } from '@/theme'
import { Text } from './Text'

/**
 * Compact, content-width pill switch (2–3 short options), for a secondary choice that sits in a header row next to a
 * title – e.g. Effort | Totals. Use `Segmented` for the main, full-width choice on a screen.
 */
export function PillToggle<T extends string>({ options, value, onChange }: { options: { value: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  return (
    <View style={{ flexDirection: 'row', backgroundColor: colors.surface, borderRadius: radius.pill, padding: 3 }}>
      {options.map((o) => {
        const active = o.value === value
        return (
          <Pressable
            key={o.value}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            onPress={() => {
              haptics.tap()
              onChange(o.value)
            }}
            style={{ paddingVertical: space(1.5), paddingHorizontal: space(3), borderRadius: radius.pill, backgroundColor: active ? colors.surface3 : 'transparent' }}
          >
            <Text variant="captionStrong" tone={active ? 'default' : 'muted'} numberOfLines={1}>{o.label}</Text>
          </Pressable>
        )
      })}
    </View>
  )
}
