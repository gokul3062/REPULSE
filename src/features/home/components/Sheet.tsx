import { Ionicons } from '@expo/vector-icons'
import type { ReactNode } from 'react'
import { Modal, Pressable, ScrollView, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Text } from '@/components/ui'
import { haptics } from '@/lib/haptics'
import { colors, MAX_WIDTH, radius, space } from '@/theme'

/** Bottom sheet (RN Modal → works on web, iOS and Android). Tap the backdrop or ✕ to close. */
export function Sheet({ visible, onClose, title, children }: { visible: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const insets = useSafeAreaInsets()
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <View style={{ flex: 1, justifyContent: 'flex-end' }}>
        <Pressable accessibilityLabel="Close" onPress={onClose} style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: 'rgba(0,0,0,0.6)' }} />
        <View
          style={{
            width: '100%',
            maxWidth: MAX_WIDTH,
            alignSelf: 'center',
            maxHeight: '88%',
            backgroundColor: colors.bgElevated,
            borderTopLeftRadius: radius.xl,
            borderTopRightRadius: radius.xl,
            borderWidth: 1,
            borderColor: colors.border,
            paddingBottom: insets.bottom + space(4),
          }}
        >
          <View style={{ alignItems: 'center', paddingTop: space(2.5) }}>
            <View style={{ width: 40, height: 4, borderRadius: 2, backgroundColor: colors.surface3 }} />
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: space(5), paddingTop: space(3), paddingBottom: space(2) }}>
            <Text variant="label" tone="muted" style={{ flex: 1 }}>{title}</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close"
              hitSlop={10}
              onPress={() => {
                haptics.tap()
                onClose()
              }}
              style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: colors.surface2, alignItems: 'center', justifyContent: 'center' }}
            >
              <Ionicons name="close" size={18} color={colors.muted} />
            </Pressable>
          </View>
          <ScrollView contentContainerStyle={{ paddingHorizontal: space(5), paddingBottom: space(2), gap: space(5) }}>{children}</ScrollView>
        </View>
      </View>
    </Modal>
  )
}
