import { Ionicons } from '@expo/vector-icons'
import { View } from 'react-native'
import { Card, Text } from '@/components/ui'
import { colors, space } from '@/theme'

type Stat = { icon: keyof typeof Ionicons.glyphMap; value: string; label: string }

/** 2×2 grid of headline numbers used on the live header and finish screen. */
export function WorkoutSummary({ stats }: { stats: Stat[] }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space(3) }}>
      {stats.map((s) => (
        <Card key={s.label} style={{ flexBasis: '46%', flexGrow: 1, gap: space(1.5), padding: space(3.5) }}>
          <Ionicons name={s.icon} size={18} color={colors.accent} />
          <Text variant="title" style={{ fontVariant: ['tabular-nums'] }} numberOfLines={1} adjustsFontSizeToFit>{s.value}</Text>
          <Text variant="caption" tone="muted">{s.label}</Text>
        </Card>
      ))}
    </View>
  )
}
