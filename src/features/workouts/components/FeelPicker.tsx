import { Pressable, View } from 'react-native'
import { Text } from '@/components/ui'
import { haptics } from '@/lib/haptics'
import { colors, radius, space } from '@/theme'
import { FEELS, type Feel } from '../types'

/** 3-face session rating: rough / ok / great. Tap the selected face again to clear it. */
export function FeelPicker({ value, onChange }: { value: Feel | null; onChange: (v: Feel | null) => void }) {
  return (
    <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', gap: space(2) }}>
      {FEELS.map((f) => {
        const on = value === f.value
        return (
          <Pressable
            key={f.value}
            accessibilityRole="radio"
            accessibilityState={{ selected: on }}
            accessibilityLabel={f.label}
            onPress={() => {
              haptics.tap()
              onChange(on ? null : f.value)
            }}
            style={({ pressed }) => ({ flex: 1, minHeight: 72, alignItems: 'center', justifyContent: 'center', gap: space(1), borderRadius: radius.md, borderWidth: 1.5, borderColor: on ? colors.accent : colors.border, backgroundColor: on ? colors.accentDim : pressed ? colors.surface2 : colors.surface })}
          >
            <Text style={{ fontSize: 26, lineHeight: 32, opacity: value && !on ? 0.45 : 1 }}>{f.emoji}</Text>
            <Text variant="captionStrong" tone={on ? 'accent' : 'muted'}>{f.label}</Text>
          </Pressable>
        )
      })}
    </View>
  )
}
