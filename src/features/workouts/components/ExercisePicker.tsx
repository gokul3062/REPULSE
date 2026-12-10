import { Ionicons } from '@expo/vector-icons'
import { useMemo, useState } from 'react'
import { FlatList, Modal, Pressable, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { Button, Chip, Input, Spinner, Text } from '@/components/ui'
import { colors, MAX_WIDTH, radius, space } from '@/theme'
import { useCreateExercise, useExercises } from '../hooks'
import { ExerciseInfoSheet, InfoButton } from './ExerciseInfoSheet'
import type { Exercise, MuscleGroup } from '../types'

const GROUPS: { value: MuscleGroup | 'all'; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'chest', label: 'Chest' },
  { value: 'back', label: 'Back' },
  { value: 'shoulders', label: 'Shoulders' },
  { value: 'arms', label: 'Arms' },
  { value: 'legs', label: 'Legs' },
  { value: 'core', label: 'Core' },
  { value: 'full_body', label: 'Full body' },
  { value: 'cardio', label: 'Cardio' },
]

/** Searchable exercise library with muscle-group filters and custom exercises. */
export function ExercisePicker({ visible, onClose, onPick }: { visible: boolean; onClose: () => void; onPick: (e: Exercise) => void }) {
  const { data, isLoading } = useExercises()
  const create = useCreateExercise()
  const [query, setQuery] = useState('')
  const [group, setGroup] = useState<MuscleGroup | 'all'>('all')
  const [infoId, setInfoId] = useState<string | null>(null)

  const list = useMemo(
    () => (data ?? []).filter((e) => (group === 'all' || e.muscle_group === group) && e.name.toLowerCase().includes(query.trim().toLowerCase())),
    [data, group, query],
  )

  async function addCustom() {
    const ex = await create.mutateAsync({ name: query, muscleGroup: group === 'all' ? 'full_body' : group })
    onPick(ex)
  }

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose} presentationStyle="pageSheet">
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
        <View style={{ flex: 1, width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center', padding: space(4), gap: space(3) }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Text variant="title">Add exercise</Text>
            <Pressable onPress={onClose} hitSlop={10}><Ionicons name="close" size={26} color={colors.text} /></Pressable>
          </View>
          <Input placeholder="Search exercises" value={query} onChangeText={setQuery} autoCapitalize="none" />
          <FlatList horizontal data={GROUPS} keyExtractor={(g) => g.value} showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space(2) }} style={{ flexGrow: 0 }} renderItem={({ item }) => <Chip label={item.label} selected={group === item.value} onPress={() => setGroup(item.value)} />} />
          {isLoading && <Spinner />}
          <FlatList
            data={list}
            keyExtractor={(e) => e.id}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ gap: space(2), paddingBottom: space(10) }}
            renderItem={({ item }) => (
              <Pressable onPress={() => onPick(item)} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: space(3), padding: space(3), borderRadius: radius.md, backgroundColor: pressed ? colors.surface2 : colors.surface, borderWidth: 1, borderColor: colors.border })}>
                <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: colors.accentDim, alignItems: 'center', justifyContent: 'center' }}>
                  <Ionicons name={item.muscle_group === 'cardio' ? 'heart' : 'barbell'} size={18} color={colors.accent} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text variant="bodyStrong">{item.name}</Text>
                  <Text variant="caption" tone="muted">{item.muscle_group.replace('_', ' ')} · {item.equipment}{item.created_by ? ' · custom' : ''}</Text>
                </View>
                <InfoButton label={item.name} onPress={() => setInfoId(item.id)} />
                <Ionicons name="add-circle" size={24} color={colors.accent} />
              </Pressable>
            )}
            ListEmptyComponent={
              !isLoading && query.trim().length > 1 ? (
                <Button variant="secondary" title={`Create "${query.trim()}"`} loading={create.isPending} onPress={addCustom} />
              ) : undefined
            }
          />
        </View>
      </SafeAreaView>
      <ExerciseInfoSheet exerciseId={infoId} onClose={() => setInfoId(null)} />
    </Modal>
  )
}
