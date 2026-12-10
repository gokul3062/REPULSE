import { Ionicons } from '@expo/vector-icons'
import { router } from 'expo-router'
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Button, Skeleton, Text } from '@/components/ui'
import { useExerciseLibrary } from '@/features/exercises/hooks'
import { useAddToWorkout } from '@/features/exercises/useAddToWorkout'
import { session, useWorkoutSession } from '@/features/workouts/session/store'
import { colors, hues, MAX_WIDTH, radius, space } from '@/theme'
import { daysAgoLabel, formatSets, MUSCLE_LABELS, rampColor } from '../data'
import { useMuscleExercises } from '../hooks'
import type { Muscle, MuscleStat } from '../types'
import { BodyTurntable } from './BodyTurntable'

/** Bottom sheet for one muscle: its numbers and the exercises that train it (mine first). */
export function MuscleSheet({ muscle, stat, days, onClose }: { muscle: Muscle | null; stat?: MuscleStat; days: number; onClose: () => void }) {
  const insets = useSafeAreaInsets()
  const { data, isLoading } = useMuscleExercises(muscle, days)
  const { data: library } = useExerciseLibrary()
  const use = useAddToWorkout()
  const active = useWorkoutSession()
  // "Train now": a workout with this muscle's top three primary moves (from my history first, then the library).
  const top = (data ?? []).filter((e) => e.isPrimary).map((e) => library?.find((x) => x.id === e.id)).filter((x): x is NonNullable<typeof x> => !!x).slice(0, 3)
  const trainNow = () => {
    if (!active) session.start('Strength')
    else if (active.endedAt) session.resume()
    const have = new Set(active?.exercises.map((x) => x.exercise.id) ?? [])
    for (const ex of top) {
      if (!have.has(ex.id)) session.addExercise({ id: ex.id, name: ex.name, muscle_group: ex.muscle_group, tracking: ex.tracking, equipment: ex.equipment })
    }
    router.push('/workout/session')
  }

  return (
    <Modal visible={!!muscle} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <View style={{ flex: 1, justifyContent: 'flex-end' }}>
        <Pressable accessibilityLabel="Close" onPress={onClose} style={[StyleSheet.absoluteFill, { backgroundColor: colors.scrim }]} />
        <View
          style={{
            width: '100%',
            maxWidth: MAX_WIDTH,
            alignSelf: 'center',
            maxHeight: '90%',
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
          {muscle && (
            <ScrollView contentContainerStyle={{ paddingHorizontal: space(4), gap: space(4) }}>
              {/* Header: name + status chips, close; then the rotating figure as the hero. */}
              <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: space(3) }}>
                <View style={{ flex: 1, minWidth: 0, gap: space(2) }}>
                  <Text variant="display" numberOfLines={1} style={{ fontSize: 34, lineHeight: 36 }}>{MUSCLE_LABELS[muscle]}</Text>
                  {stat && (
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space(2) }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: space(2.5), paddingVertical: space(1), borderRadius: radius.pill, backgroundColor: colors.surface }}>
                        <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: rampColor('recovery', stat.recovery / 100) }} />
                        <Text variant="captionStrong">{stat.recovery}% recovered</Text>
                      </View>
                      <View style={{ paddingHorizontal: space(2.5), paddingVertical: space(1), borderRadius: radius.pill, backgroundColor: colors.surface }}>
                        <Text variant="captionStrong" tone="muted">{stat.daysSince == null ? 'Not trained yet' : `Trained ${daysAgoLabel(stat.daysSince)}`}</Text>
                      </View>
                      <View style={{ paddingHorizontal: space(2.5), paddingVertical: space(1), borderRadius: radius.pill, backgroundColor: colors.surface }}>
                        <Text variant="captionStrong" tone="muted">{formatSets(stat.sets)} sets · {days}d</Text>
                      </View>
                    </View>
                  )}
                </View>
                <Pressable onPress={onClose} hitSlop={12} accessibilityLabel="Close" style={{ width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface }}>
                  <Ionicons name="close" size={20} color={colors.muted} />
                </Pressable>
              </View>

              <BodyTurntable key={muscle} muscle={muscle} height={250} />

              <View style={{ gap: space(2) }}>
                <Text variant="heading">Best exercises</Text>
                {isLoading &&
                  [0, 1, 2, 3].map((i) => <Skeleton key={i} height={52} r={radius.md} />)}
                {data?.map((e) => (
                  <View key={e.id} style={{ flexDirection: 'row', alignItems: 'center', borderRadius: radius.lg, backgroundColor: colors.surface }}>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Open ${e.name}`}
                      onPress={() => {
                        onClose()
                        router.push(`/exercises/${e.id}`)
                      }}
                      style={({ pressed }) => ({ flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: space(3), padding: space(3.5), borderRadius: radius.lg, backgroundColor: pressed ? colors.surface2 : 'transparent' })}
                    >
                      <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: e.isPrimary ? hues.training : colors.accentDeep }} />
                      <View style={{ flex: 1, minWidth: 0 }}>
                        <Text variant="bodyStrong" numberOfLines={1}>{e.name}</Text>
                        <Text variant="caption" tone="muted" numberOfLines={1}>
                          {e.isPrimary ? 'Primary' : 'Secondary'} · {e.equipment}
                          {e.mySets > 0 ? ` · you: ${formatSets(e.mySets)} sets` : ''}
                        </Text>
                      </View>
                    </Pressable>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Add ${e.name} to workout`}
                      onPress={() => {
                        const lib = library?.find((x) => x.id === e.id)
                        if (!lib) return
                        onClose()
                        use.run(lib)
                      }}
                      hitSlop={6}
                      style={({ pressed }) => ({ width: 36, height: 36, marginRight: space(3), borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: pressed ? colors.surface3 : colors.surface2 })}
                    >
                      <Ionicons name="add" size={18} color={colors.text} />
                    </Pressable>
                  </View>
                ))}
                {!isLoading && !data?.length && <Text tone="muted">No exercises in the library train this muscle yet.</Text>}
                <View style={{ gap: space(2), marginTop: space(2) }}>
                  {top.length > 0 && (
                    <Button
                      title={`Train ${MUSCLE_LABELS[muscle].toLowerCase()} now`}
                      icon={<Ionicons name="flash" size={18} color={colors.accentText} />}
                      onPress={() => {
                        onClose()
                        trainNow()
                      }}
                    />
                  )}
                  <Button
                    variant="secondary"
                    title={`Browse all ${MUSCLE_LABELS[muscle].toLowerCase()} exercises`}
                    icon={<Ionicons name="grid-outline" size={16} color={colors.text} />}
                    onPress={() => {
                      onClose()
                      router.push({ pathname: '/exercises', params: { muscle } })
                    }}
                  />
                </View>
              </View>
            </ScrollView>
          )}
        </View>
      </View>
    </Modal>
  )
}
