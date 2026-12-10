import type { ReactNode } from 'react'
import { View } from 'react-native'
import { space } from '@/theme'
import { Card } from './Card'
import { Text } from './Text'

/** Big-number KPI tile (streak, steps, workouts). */
export function StatTile({ icon, value, label, accent }: { icon?: ReactNode; value: string | number; label: string; accent?: boolean }) {
  return (
    <Card accent={accent} style={{ flex: 1, gap: space(2) }}>
      {icon}
      <View>
        <Text variant="number" style={{ fontVariant: ['tabular-nums'] }}>{value}</Text>
        <Text variant="caption" tone="muted">{label}</Text>
      </View>
    </Card>
  )
}
