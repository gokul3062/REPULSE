import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Button, Chip, Text } from '@/components/ui'
import { MUSCLE_LABELS, MUSCLES } from '@/features/muscles'
import { colors, MAX_WIDTH, radius, space } from '@/theme'
import { CATEGORY_LABELS, EQUIPMENT, EQUIPMENT_LABELS, LEVEL_LABELS, LEVELS, LIBRARY_CATEGORIES, type ExerciseFilter } from '../types'

type Facet = 'muscle' | 'equipment' | 'level' | 'category'

function Section<T extends string>({ title, options, labels, value, onPick }: { title: string; options: readonly T[]; labels: Record<T, string>; value: T | null; onPick: (v: T | null) => void }) {
  return (
    <View style={{ gap: space(3) }}>
      <Text variant="label" tone="muted">{title}</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space(2) }}>
        {options.map((o) => (
          <Chip key={o} label={labels[o]} selected={value === o} onPress={() => onPick(value === o ? null : o)} />
        ))}
      </View>
    </View>
  )
}

/** Bottom sheet with the secondary filters (muscle, equipment, level, type). Applies live; the button shows the count. */
export function FilterSheet({ visible, filter, count, onChange, onClose }: { visible: boolean; filter: ExerciseFilter; count: number; onChange: (patch: Partial<ExerciseFilter>) => void; onClose: () => void }) {
  const insets = useSafeAreaInsets()
  const set = (k: Facet) => (v: string | null) => onChange({ [k]: v } as Partial<ExerciseFilter>)
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <View style={{ flex: 1, justifyContent: 'flex-end' }}>
        <Pressable accessibilityLabel="Close filters" onPress={onClose} style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.55)' }]} />
        <View
          style={{
            width: '100%',
            maxWidth: MAX_WIDTH,
            alignSelf: 'center',
            maxHeight: '85%',
            backgroundColor: colors.bgElevated,
            borderTopLeftRadius: radius.xl,
            borderTopRightRadius: radius.xl,
            borderWidth: 1,
            borderColor: colors.border,
            paddingTop: space(2),
            paddingBottom: insets.bottom + space(4),
          }}
        >
          <View style={{ alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: colors.surface3, marginBottom: space(3) }} />
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: space(5), paddingBottom: space(3) }}>
            <Text variant="title">Filters</Text>
            <Pressable onPress={() => onChange({ muscle: null, equipment: null, level: null, category: null })} hitSlop={10} accessibilityRole="button">
              <Text variant="captionStrong" tone="accent">Reset</Text>
            </Pressable>
          </View>
          <ScrollView contentContainerStyle={{ paddingHorizontal: space(5), paddingBottom: space(4), gap: space(6) }}>
            <Section title="Muscle" options={MUSCLES} labels={MUSCLE_LABELS} value={filter.muscle} onPick={set('muscle')} />
            <Section title="Equipment" options={EQUIPMENT} labels={EQUIPMENT_LABELS} value={filter.equipment} onPick={set('equipment')} />
            <Section title="Level" options={LEVELS} labels={LEVEL_LABELS} value={filter.level} onPick={set('level')} />
            <Section title="Type" options={LIBRARY_CATEGORIES} labels={CATEGORY_LABELS} value={filter.category} onPick={set('category')} />
          </ScrollView>
          <View style={{ paddingHorizontal: space(5), paddingTop: space(3) }}>
            <Button title={count === 1 ? 'Show 1 exercise' : `Show ${count} exercises`} onPress={onClose} />
          </View>
        </View>
      </View>
    </Modal>
  )
}
