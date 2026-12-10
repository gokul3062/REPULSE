import { Ionicons } from '@expo/vector-icons'
import { Modal, Pressable, ScrollView, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { Text } from '@/components/ui'
import { colors, MAX_WIDTH, radius, space } from '@/theme'
import { useTemplateGroups } from '../hooks'
import type { WorkoutTemplate } from '../types'
import { TemplateCard } from './TemplateCard'

/**
 * Pick a routine for a plan slot.
 * onPick(template) = that routine · onPick(null) = rest day · onPick(undefined) = clear.
 */
export function TemplatePickerSheet({ visible, title, onClose, onPick, allowRest, allowClear }: { visible: boolean; title: string; onClose: () => void; onPick: (t: WorkoutTemplate | null | undefined) => void; allowRest?: boolean; allowClear?: boolean }) {
  const { mine, squad, builtin } = useTemplateGroups()
  const sections = [
    { title: 'My templates', items: mine, mine: true },
    { title: 'Shared by my squad', items: squad, mine: false },
    { title: 'Built-in plans', items: builtin, mine: false },
  ].filter((s) => s.items.length)

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
        <View style={{ flex: 1, width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center', padding: space(4), gap: space(3) }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Text variant="title">{title}</Text>
            <Pressable onPress={onClose} hitSlop={10} accessibilityLabel="Close"><Ionicons name="close" size={26} color={colors.text} /></Pressable>
          </View>
          <ScrollView contentContainerStyle={{ gap: space(2), paddingBottom: space(10) }}>
            {(allowRest || allowClear) && (
              <View style={{ flexDirection: 'row', gap: space(2) }}>
                {allowRest && <Choice icon="bed-outline" label="Rest day" onPress={() => onPick(null)} />}
                {allowClear && <Choice icon="close-circle-outline" label="Clear day" onPress={() => onPick(undefined)} />}
              </View>
            )}
            {sections.map((s) => (
              <View key={s.title} style={{ gap: space(2), marginTop: space(2) }}>
                <Text variant="label" tone="muted">{s.title}</Text>
                {s.items.map((t) => <TemplateCard key={t.id} template={t} mine={s.mine} onPress={() => onPick(t)} right={<Ionicons name="add-circle" size={22} color={colors.accent} />} />)}
              </View>
            ))}
          </ScrollView>
        </View>
      </SafeAreaView>
    </Modal>
  )
}

function Choice({ icon, label, onPress }: { icon: keyof typeof Ionicons.glyphMap; label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => ({ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space(2), padding: space(3), borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: pressed ? colors.surface2 : colors.surface })}>
      <Ionicons name={icon} size={18} color={colors.muted} />
      <Text variant="captionStrong">{label}</Text>
    </Pressable>
  )
}
