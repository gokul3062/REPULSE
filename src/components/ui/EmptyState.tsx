import type { ReactNode } from 'react'
import { View } from 'react-native'
import { space } from '@/theme'
import { Text } from './Text'

export function EmptyState({ title, hint, action }: { title: string; hint?: string; action?: ReactNode }) {
  return (
    <View style={{ alignItems: 'center', gap: space(2), paddingVertical: space(10), paddingHorizontal: space(6) }}>
      <Text variant="heading" style={{ textAlign: 'center' }}>{title}</Text>
      {hint && <Text tone="muted" style={{ textAlign: 'center' }}>{hint}</Text>}
      {action && <View style={{ marginTop: space(2) }}>{action}</View>}
    </View>
  )
}
