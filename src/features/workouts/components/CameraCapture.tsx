import { Ionicons } from '@expo/vector-icons'
import { CameraView, useCameraPermissions, type CameraType } from 'expo-camera'
import { useRef, useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import { Button, Card, Text } from '@/components/ui'
import { haptics } from '@/lib/haptics'
import { colors, radius, space } from '@/theme'

/** Live camera only – deliberately no gallery picker, so every check-in is taken in the moment. */
export function CameraCapture({ onCapture }: { onCapture: (uri: string) => void }) {
  const [permission, requestPermission] = useCameraPermissions()
  const [facing, setFacing] = useState<CameraType>('front')
  const [ready, setReady] = useState(false)
  const [busy, setBusy] = useState(false)
  const camera = useRef<CameraView>(null)

  if (!permission) return null
  if (!permission.granted) {
    return (
      <Card style={{ gap: space(4), alignItems: 'center', paddingVertical: space(10) }}>
        <Ionicons name="camera-outline" size={40} color={colors.accent} />
        <Text variant="heading">Camera access needed</Text>
        <Text tone="muted" style={{ textAlign: 'center' }}>Workouts are logged with a live photo so your squad knows it’s real.</Text>
        <Button title="Allow camera" onPress={requestPermission} />
      </Card>
    )
  }

  async function shoot() {
    if (!camera.current || !ready || busy) return
    setBusy(true)
    haptics.tap()
    try {
      const photo = await camera.current.takePictureAsync({ quality: 0.85 })
      if (photo?.uri) onCapture(photo.uri)
    } finally {
      setBusy(false)
    }
  }

  return (
    <View style={styles.frame}>
      <CameraView ref={camera} style={StyleSheet.absoluteFill} facing={facing} onCameraReady={() => setReady(true)} />
      <View style={styles.controls}>
        <View style={{ width: 48 }} />
        <Pressable accessibilityLabel="Take photo" onPress={shoot} style={[styles.shutter, (!ready || busy) && { opacity: 0.5 }]}>
          <View style={styles.shutterInner} />
        </Pressable>
        <Pressable accessibilityLabel="Flip camera" onPress={() => setFacing(facing === 'front' ? 'back' : 'front')} style={styles.flip}>
          <Ionicons name="camera-reverse-outline" size={24} color={colors.text} />
        </Pressable>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  frame: { width: '100%', aspectRatio: 3 / 4, borderRadius: radius.xl, overflow: 'hidden', backgroundColor: colors.shadow, borderWidth: 1, borderColor: colors.border },
  controls: { position: 'absolute', bottom: space(5), left: 0, right: 0, flexDirection: 'row', justifyContent: 'space-around', alignItems: 'center' },
  shutter: { width: 76, height: 76, borderRadius: 38, borderWidth: 4, borderColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
  shutterInner: { width: 58, height: 58, borderRadius: 29, backgroundColor: colors.text },
  flip: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.scrim, alignItems: 'center', justifyContent: 'center' },
})
