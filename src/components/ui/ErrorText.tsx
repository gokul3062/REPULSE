import { View } from 'react-native'
import { colors, radius, space } from '@/theme'
import { Text } from './Text'

export function ErrorText({ error }: { error?: string | null }) {
  if (!error) return null
  return (
    <View style={{ backgroundColor: colors.dangerDim, borderRadius: radius.sm, padding: space(3) }}>
      <Text variant="caption" tone="danger">{error}</Text>
    </View>
  )
}
