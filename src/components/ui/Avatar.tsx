import { Image } from 'expo-image'
import { View } from 'react-native'
import { colors, fonts } from '@/theme'
import { Text } from './Text'

export function Avatar({ name, url, size = 40 }: { name: string; url?: string | null; size?: number }) {
  if (url) return <Image source={{ uri: url }} style={{ width: size, height: size, borderRadius: size / 2 }} />
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: colors.accentDim,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Text tone="accent" style={{ fontFamily: fonts.display, fontSize: size * 0.5, lineHeight: size * 0.56 }}>{name.slice(0, 1).toUpperCase()}</Text>
    </View>
  )
}
