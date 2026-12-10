import type { ReactNode } from 'react'
import { View } from 'react-native'
import { Text } from '@/components/ui'
import { space } from '@/theme'

export function PageHeader({ eyebrow, title, subtitle, action }: { eyebrow?: string; title: string; subtitle?: string; action?: ReactNode }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: space(3) }}>
      <View style={{ flex: 1, gap: space(1) }}>
        {eyebrow && <Text variant="label" tone="accent">{eyebrow}</Text>}
        <Text variant="title">{title}</Text>
        {subtitle && <Text tone="muted">{subtitle}</Text>}
      </View>
      {action}
    </View>
  )
}
