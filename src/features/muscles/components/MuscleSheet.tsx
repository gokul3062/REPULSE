import { Ionicons } from '@expo/vector-icons'
import { router } from 'expo-router'
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Skeleton, Text } from '@/components/ui'
import { colors, MAX_WIDTH, radius, space } from '@/theme'
import { daysAgoLabel, formatSets, MUSCLE_LABELS, rampColor } from '../data'
import { useMuscleExercises } from '../hooks'
import type { Muscle, MuscleStat } from '../types'
import { MiniBody } from './MiniBody'

function Stat({ label, value, color }: { label: string; value: string; color?: string }) {
  return (
    <View style={{ flex: 1, gap: 2, padding: space(3), borderRadius: radius.md, backgroundColor: colors.surface2 }}>
      <Text variant="label" tone="faint" numberOfLines={1}>{label}</Text>
      <Text variant="bodyStrong" numberOfLines={1} style={color ? { color } : undefined}>{value}</Text>
    </View>
  )
}

/** Bottom sheet for one muscle: its numbers and the exercises that train it (mine first). */
export function MuscleSheet({ muscle, stat, days, onClose }: { muscle: Muscle | null; stat?: MuscleStat; days: number; onClose: () => void }) {
  const insets = useSafeAreaInsets()
  const { data, isLoading } = useMuscleExercises(muscle, days)

  return (
    <Modal visible={!!muscle} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <View style={{ flex: 1, justifyContent: 'flex-end' }}>
        <Pressable accessibilityLabel="Close" onPress={onClose} style={[StyleSheet.absoluteFill, { backgroundColor: colors.scrim }]} />
        <View
          style={{
            width: '100%',
            maxWidth: MAX_WIDTH,
            alignSelf: 'center',
            maxHeight: '78%',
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
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(3) }}>
                <MiniBody muscles={[muscle]} size={48} />
                <View style={{ flex: 1 }}>
                  <Text variant="label" tone="accent">Muscle</Text>
                  <Text variant="title" numberOfLines={1}>{MUSCLE_LABELS[muscle]}</Text>
                </View>
                <Pressable onPress={onClose} hitSlop={12} accessibilityLabel="Close">
                  <Ionicons name="close" size={24} color={colors.muted} />
                </Pressable>
              </View>

              {stat && (
                <View style={{ flexDirection: 'row', gap: space(2) }}>
                  <Stat label={`Sets · ${days}d`} value={formatSets(stat.sets)} />
                  <Stat label="Recovery" value={`${stat.recovery}%`} color={rampColor('recovery', stat.recovery / 100)} />
                  <Stat label="Last" value={daysAgoLabel(stat.daysSince)} />
                </View>
              )}

              <View style={{ gap: space(2) }}>
                <Text variant="label" tone="muted">Top exercises</Text>
                {isLoading &&
                  [0, 1, 2, 3].map((i) => <Skeleton key={i} height={52} r={radius.md} />)}
                {data?.map((e) => (
                  <View
                    key={e.id}
                    style={{ flexDirection: 'row', alignItems: 'center', gap: space(3), padding: space(3), borderRadius: radius.md, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border }}
                  >
                    <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: e.isPrimary ? colors.accent : colors.accentDeep }} />
                    <View style={{ flex: 1 }}>
                      <Text variant="bodyStrong" numberOfLines={1}>{e.name}</Text>
                      <Text variant="caption" tone="muted" numberOfLines={1}>
                        {e.isPrimary ? 'Primary' : 'Secondary'} · {e.equipment}
                      </Text>
                    </View>
                    {e.mySets > 0 && (
                      <Text variant="captionStrong" tone="accent">{formatSets(e.mySets)} sets</Text>
                    )}
                  </View>
                ))}
                {!isLoading && !data?.length && <Text tone="muted">No exercises in the library train this muscle yet.</Text>}
                <Pressable
                  onPress={() => {
                    onClose()
                    router.push({ pathname: '/exercises', params: { muscle } })
                  }}
                  accessibilityRole="button"
                  hitSlop={6}
                  style={{ alignSelf: 'center', paddingVertical: space(2) }}
                >
                  <Text variant="captionStrong" tone="accent">Browse all {MUSCLE_LABELS[muscle].toLowerCase()} exercises</Text>
                </Pressable>
              </View>
            </ScrollView>
          )}
        </View>
      </View>
    </Modal>
  )
}
