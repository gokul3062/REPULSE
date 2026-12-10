import { View } from 'react-native'
import { Text } from '@/components/ui'
import { colors, radius, space } from '@/theme'

/** Calm "on a break 🌿" pill for squad pulse rows (squad_pulse().paused). The reason is never shown. */
export function BreakChip({ compact }: { compact?: boolean }) {
  return (
    <View
      accessibilityLabel="On a break"
      style={{
        alignSelf: 'flex-start',
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: compact ? space(2) : space(2.5),
        paddingVertical: compact ? 2 : space(1),
        borderRadius: radius.pill,
        backgroundColor: colors.surface2,
        borderWidth: 1,
        borderColor: colors.border,
      }}
    >
      <Text variant="caption" tone="muted" numberOfLines={1}>on a break 🌿</Text>
    </View>
  )
}
