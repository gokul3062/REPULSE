import { Ionicons } from '@expo/vector-icons'
import { Modal, Platform, Pressable, StyleSheet, View } from 'react-native'
import Animated, { SlideInDown } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Text } from '@/components/ui'
import { colors, MAX_WIDTH, radius, space } from '@/theme'

export interface SheetAction {
  label: string
  icon: keyof typeof Ionicons.glyphMap
  destructive?: boolean
  onPress: () => void
}

/** Bottom action menu (… button). Closes before running the chosen action. */
export function ActionSheet({ visible, onClose, actions, title }: { visible: boolean; onClose: () => void; actions: SheetAction[]; title?: string }) {
  const insets = useSafeAreaInsets()
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable accessibilityLabel="Close menu" style={styles.backdrop} onPress={onClose}>
        <Animated.View entering={SlideInDown.springify().damping(20)} style={[styles.sheet, { paddingBottom: space(4) + insets.bottom }]}>
          <Pressable>
            {title && <Text variant="label" tone="muted" style={{ paddingHorizontal: space(2), paddingBottom: space(2) }}>{title}</Text>}
            {actions.map((a) => (
              <Pressable
                key={a.label}
                accessibilityRole="button"
                onPress={() => {
                  onClose()
                  // iOS can't present a new modal (alert / report sheet) while this one is still animating out.
                  setTimeout(a.onPress, Platform.OS === 'ios' ? 350 : 0)
                }}
                style={({ pressed }) => [styles.item, pressed && { backgroundColor: colors.surface3 }]}
              >
                <Ionicons name={a.icon} size={20} color={a.destructive ? colors.danger : colors.text} />
                <Text variant="bodyStrong" tone={a.destructive ? 'danger' : 'default'}>{a.label}</Text>
              </Pressable>
            ))}
            <View style={styles.divider} />
            <Pressable accessibilityRole="button" onPress={onClose} style={({ pressed }) => [styles.item, pressed && { backgroundColor: colors.surface3 }]}>
              <Ionicons name="close" size={20} color={colors.muted} />
              <Text variant="bodyStrong" tone="muted">Cancel</Text>
            </Pressable>
          </Pressable>
        </Animated.View>
      </Pressable>
    </Modal>
  )
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'flex-end' },
  sheet: {
    width: '100%',
    maxWidth: MAX_WIDTH,
    alignSelf: 'center',
    backgroundColor: colors.bgElevated,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    padding: space(3),
  },
  item: { flexDirection: 'row', alignItems: 'center', gap: space(3), minHeight: 52, paddingHorizontal: space(3), borderRadius: radius.md },
  divider: { height: 1, backgroundColor: colors.border, marginVertical: space(1) },
})
