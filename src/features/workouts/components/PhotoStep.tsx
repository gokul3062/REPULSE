import { Image } from 'expo-image'
import { useState } from 'react'
import { ActivityIndicator, Pressable, View } from 'react-native'
import { ErrorText, Text } from '@/components/ui'
import { useMySquads } from '@/features/squads/hooks'
import { NoBodyPhotosNotice, stripExif } from '@/features/wellbeing'
import { errorMessage } from '@/lib/errors'
import { colors, radius, space } from '@/theme'
import { CameraCapture } from './CameraCapture'

/**
 * Live photo (camera only) with a retake option once captured. Every capture is re-encoded without metadata
 * (EXIF: GPS, device, timestamps) before it reaches the form, so nothing location-revealing is ever uploaded.
 */
export function PhotoStep({ uri, onChange }: { uri: string | null; onChange: (uri: string | null) => void }) {
  const [processing, setProcessing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  // The post is shared with every squad I'm in, so show the reminder if any of them asks for it.
  const { data: squads } = useMySquads()
  const noBodySquad = squads?.find((s) => s.no_body_photos)?.id

  async function capture(raw: string) {
    setProcessing(true)
    setError(null)
    try {
      onChange(await stripExif(raw))
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setProcessing(false)
    }
  }

  return (
    <View style={{ gap: space(3) }}>
      {noBodySquad && <NoBodyPhotosNotice squadId={noBodySquad} />}
      {processing ? (
        <View style={{ width: '100%', aspectRatio: 3 / 4, borderRadius: radius.xl, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface2, alignItems: 'center', justifyContent: 'center', gap: space(2) }}>
          <ActivityIndicator color={colors.accent} />
          <Text variant="caption" tone="muted">Preparing photo…</Text>
        </View>
      ) : uri ? (
        <View style={{ borderRadius: radius.lg, overflow: 'hidden', borderWidth: 1, borderColor: colors.border }}>
          <Image source={{ uri }} style={{ width: '100%', aspectRatio: 4 / 5 }} contentFit="cover" />
          <Pressable onPress={() => onChange(null)} style={{ position: 'absolute', top: space(3), right: space(3), paddingHorizontal: space(3), paddingVertical: space(2), borderRadius: radius.pill, backgroundColor: 'rgba(0,0,0,0.6)' }}>
            <Text variant="captionStrong">Retake</Text>
          </Pressable>
        </View>
      ) : (
        <CameraCapture onCapture={capture} />
      )}
      <ErrorText error={error} />
    </View>
  )
}
