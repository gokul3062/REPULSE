import { Image } from 'expo-image'
import { Pressable, View } from 'react-native'
import { Text } from '@/components/ui'
import { colors, radius, space } from '@/theme'
import { CameraCapture } from './CameraCapture'

/** Live photo (camera only) with a retake option once captured. */
export function PhotoStep({ uri, onChange }: { uri: string | null; onChange: (uri: string | null) => void }) {
  if (!uri) return <CameraCapture onCapture={onChange} />
  return (
    <View style={{ borderRadius: radius.lg, overflow: 'hidden', borderWidth: 1, borderColor: colors.border }}>
      <Image source={{ uri }} style={{ width: '100%', aspectRatio: 4 / 5 }} contentFit="cover" />
      <Pressable onPress={() => onChange(null)} style={{ position: 'absolute', top: space(3), right: space(3), paddingHorizontal: space(3), paddingVertical: space(2), borderRadius: radius.pill, backgroundColor: 'rgba(0,0,0,0.6)' }}>
        <Text variant="caption" style={{ fontWeight: '700' }}>Retake</Text>
      </Pressable>
    </View>
  )
}
