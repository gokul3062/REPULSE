import { Pressable } from 'react-native'
import { haptics } from '@/lib/haptics'
import { colors, radius, space } from '@/theme'
import { Text } from './Text'

export function Chip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole={'checkbox' as const}
      accessibilityState={{ checked: selected }}
      onPress={() => {
        haptics.tap()
        onPress()
      }}
      style={{
        paddingHorizontal: space(4),
        paddingVertical: space(2.5),
        borderRadius: radius.pill,
        borderWidth: 1.5,
        borderColor: selected ? colors.accent : colors.border,
        backgroundColor: selected ? colors.accent : colors.surface,
      }}
    >
      <Text variant="caption" tone={selected ? 'onAccent' : 'default'} style={{ fontWeight: '700' }}>{label}</Text>
    </Pressable>
  )
}
