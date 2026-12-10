import { Ionicons } from '@expo/vector-icons'
import { router } from 'expo-router'
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Button, Skeleton, Text } from '@/components/ui'
import { equipmentLabel, ExerciseFrames, frameUrls, groupLabel, LEVEL_LABELS, useExerciseDetail } from '@/features/exercises'
import { colors, MAX_WIDTH, radius, space } from '@/theme'

/** Bottom sheet with an exercise's pictures (start/end loop) and numbered steps; links to the full exercise page. */
export function ExerciseInfoSheet({ exerciseId, onClose, fullPage = true }: { exerciseId: string | null; onClose: () => void; fullPage?: boolean }) {
  const insets = useSafeAreaInsets()
  const { data: ex, isPlaceholderData, isLoading } = useExerciseDetail(exerciseId)
  const steps = ex?.steps.length ? ex.steps : ex?.instructions ? [ex.instructions] : []
  const loadingSteps = isLoading || isPlaceholderData

  return (
    <Modal visible={!!exerciseId} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <View style={{ flex: 1, justifyContent: 'flex-end' }}>
        <Pressable accessibilityLabel="Close" onPress={onClose} style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.6)' }]} />
        <View
          style={{
            width: '100%',
            maxWidth: MAX_WIDTH,
            alignSelf: 'center',
            maxHeight: '88%',
            backgroundColor: colors.bgElevated,
            borderTopLeftRadius: radius.xl,
            borderTopRightRadius: radius.xl,
            paddingTop: space(2),
            paddingBottom: insets.bottom + space(4),
          }}
        >
          <View style={{ alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: colors.surface3, marginBottom: space(3) }} />
          <ScrollView contentContainerStyle={{ paddingHorizontal: space(5), gap: space(5), paddingBottom: space(2) }}>
            <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: space(3) }}>
              <View style={{ flex: 1, gap: 2 }}>
                <Text variant="title">{ex?.name ?? 'Exercise'}</Text>
                {ex && (
                  <Text variant="caption" tone="muted">
                    {[groupLabel(ex.muscle_group), equipmentLabel(ex.equipment), ex.level && LEVEL_LABELS[ex.level]].filter(Boolean).join(' · ')}
                  </Text>
                )}
              </View>
              <Pressable onPress={onClose} hitSlop={12} accessibilityLabel="Close" accessibilityRole="button">
                <Ionicons name="close" size={24} color={colors.muted} />
              </Pressable>
            </View>
            {ex && frameUrls(ex).length > 0 && <ExerciseFrames frames={frameUrls(ex)} cardio={ex.muscle_group === 'cardio'} />}
            <View style={{ gap: space(3) }}>
              <Text variant="label" tone="muted">How to</Text>
              {loadingSteps ? (
                [0, 1, 2].map((i) => <Skeleton key={i} height={36} r={radius.sm} />)
              ) : steps.length ? (
                steps.map((s, i) => (
                  <View key={i} style={{ flexDirection: 'row', gap: space(3) }}>
                    <Text variant="captionStrong" tone="accent" style={{ width: 18 }}>{i + 1}</Text>
                    <Text style={{ flex: 1, minWidth: 0 }}>{s}</Text>
                  </View>
                ))
              ) : (
                <Text tone="muted">No instructions yet for this exercise. Move with control through a full, pain-free range of motion.</Text>
              )}
            </View>
          </ScrollView>
          <View style={{ flexDirection: 'row', gap: space(2), paddingHorizontal: space(5), paddingTop: space(3) }}>
            {exerciseId && fullPage && (
              <Button
                style={{ flex: 1 }}
                variant="ghost"
                title="Guided set"
                onPress={() => {
                  onClose()
                  router.push({ pathname: '/exercises/guide/[id]', params: { id: exerciseId } })
                }}
              />
            )}
            <Button style={{ flex: 1 }} variant="secondary" title="Got it" onPress={onClose} />
          </View>
        </View>
      </View>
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
