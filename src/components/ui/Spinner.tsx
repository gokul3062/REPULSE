import { ActivityIndicator, View } from 'react-native'
import { colors, space } from '@/theme'

export function Spinner() {
  return (
    <View style={{ padding: space(8), alignItems: 'center' }}>
      <ActivityIndicator color={colors.accent} />
    </View>
  )
}
