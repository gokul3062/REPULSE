import { Ionicons } from '@expo/vector-icons'
import { Modal, Pressable, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { Button, Text } from '@/components/ui'
import { colors, MAX_WIDTH, radius, space } from '@/theme'
import { useExercises } from '../hooks'

/** Bottom sheet with an exercise’s how-to cue. Looks the exercise up in the cached library by id. */
export function ExerciseInfoSheet({ exerciseId, onClose }: { exerciseId: string | null; onClose: () => void }) {
  const { data } = useExercises()
  const ex = exerciseId ? data?.find((e) => e.id === exerciseId) : undefined

  return (
    <Modal visible={!!exerciseId} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable accessibilityLabel="Close" onPress={onClose} style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end' }}>
        <Pressable onPress={() => {}} style={{ width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center' }}>
          <SafeAreaView edges={['bottom']} style={{ backgroundColor: colors.bgElevated, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, borderWidth: 1, borderColor: colors.border, padding: space(5), gap: space(4) }}>
            <View style={{ alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: colors.surface3 }} />
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(3) }}>
              <View style={{ width: 48, height: 48, borderRadius: 14, backgroundColor: colors.accentDim, alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name={ex?.muscle_group === 'cardio' ? 'heart' : 'barbell'} size={22} color={colors.accent} />
              </View>
              <View style={{ flex: 1 }}>
                <Text variant="title">{ex?.name ?? 'Exercise'}</Text>
                {ex && <Text variant="caption" tone="muted">{ex.muscle_group.replace('_', ' ')} · {ex.equipment}</Text>}
              </View>
            </View>
            <View style={{ gap: space(2) }}>
              <Text variant="label" tone="accent">How to</Text>
              <Text>{ex?.instructions || 'No instructions yet for this exercise. Move with control through a full, pain-free range of motion.'}</Text>
            </View>
            <Button variant="secondary" title="Got it" onPress={onClose} />
          </SafeAreaView>
        </Pressable>
      </Pressable>
    </Modal>
  )
}

/** Small ⓘ button that opens the sheet. */
export function InfoButton({ onPress, label }: { onPress: () => void; label: string }) {
  return (
    <Pressable accessibilityLabel={`How to do ${label}`} onPress={onPress} hitSlop={10} style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}>
      <Ionicons name="information-circle-outline" size={22} color={colors.muted} />
    </Pressable>
  )
}
