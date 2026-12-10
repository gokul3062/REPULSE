import { View } from 'react-native'
import { Text } from '@/components/ui'
import { space } from '@/theme'

export function StepTitle({ eyebrow, title, subtitle }: { eyebrow?: string; title: string; subtitle?: string }) {
  return (
    <View style={{ gap: space(2), marginBottom: space(2) }}>
      {eyebrow && <Text variant="label" tone="accent">{eyebrow}</Text>}
      <Text variant="title">{title}</Text>
      {subtitle && <Text tone="muted">{subtitle}</Text>}
    </View>
  )
}
