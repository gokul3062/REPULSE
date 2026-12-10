import { Pressable } from 'react-native'
import { Text } from '@/components/ui'

export function TextLink({ label, onPress, tone = 'muted' }: { label: string; onPress: () => void; tone?: 'muted' | 'accent' }) {
  return (
    <Pressable onPress={onPress} hitSlop={8} style={{ alignSelf: 'center', paddingVertical: 4 }}>
      <Text variant="caption" tone={tone} style={{ fontWeight: '600' }}>{label}</Text>
    </Pressable>
  )
}
