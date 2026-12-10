import { Ionicons } from '@expo/vector-icons'
import { Pressable, ScrollView, View } from 'react-native'
import { Button, Text } from '@/components/ui'
import { colors, MAX_WIDTH, radius, space } from '@/theme'
import { formatDuration } from '../calories'
import type { SessionExercise } from '../session/store'
import { useElapsedSeconds } from './SessionTimer'

interface Props {
  title: string
  startedAt: string
  endedAt: string | null
  kcal: (seconds: number) => number
  exercises: SessionExercise[]
  sets: { done: number; total: number }
  volume: { done: number; planned: number; unit: string }
  onBack: () => void
  onFinish: () => void
  onJump: (index: number) => void
}

/** Fixed session header: back, title, elapsed, Finish · exercise pager dots, "6/17 sets" · running volume bar. */
export function SessionHeader({ title, startedAt, endedAt, kcal, exercises, sets, volume, onBack, onFinish, onJump }: Props) {
  const seconds = useElapsedSeconds(startedAt, endedAt)
  const current = exercises.findIndex((e) => e.sets.some((x) => !x.done))
  const pct = volume.planned > 0 ? Math.min(1, volume.done / volume.planned) : volume.done > 0 ? 1 : 0

  return (
    <View style={{ borderBottomWidth: 1, borderBottomColor: colors.border, backgroundColor: colors.bg }}>
      <View style={{ width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center', paddingHorizontal: space(4), paddingTop: space(2), paddingBottom: space(3), gap: space(2.5) }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(3) }}>
          <Pressable accessibilityRole="button" accessibilityLabel="Minimise workout" onPress={onBack} hitSlop={10}>
            <Ionicons name="chevron-down" size={26} color={colors.text} />
          </Pressable>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text variant="label" tone="accent" numberOfLines={1}>{title}</Text>
            <Text variant="heading" numberOfLines={1} style={{ fontVariant: ['tabular-nums'] }}>
              {formatDuration(seconds)}
              <Text variant="caption" tone="muted">{`  ·  ~${kcal(seconds)} kcal`}</Text>
            </Text>
          </View>
          <Button size="sm" title="Finish" onPress={onFinish} />
        </View>

        {exercises.length > 0 && (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(3) }}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flex: 1 }} contentContainerStyle={{ alignItems: 'center', gap: space(1.5) }}>
              {exercises.map((e, i) => {
                const done = e.sets.length > 0 && e.sets.every((x) => x.done)
                const active = i === current
                return (
                  <Pressable key={e.key} accessibilityRole="button" accessibilityLabel={`Go to ${e.exercise.name}${done ? ', done' : ''}`} onPress={() => onJump(i)} hitSlop={{ top: 10, bottom: 10, left: 2, right: 2 }} style={{ height: 20, justifyContent: 'center' }}>
                    <View style={{ width: active ? 22 : 10, height: 10, borderRadius: 5, backgroundColor: done ? colors.accent : active ? colors.accentDim : colors.surface3, borderWidth: active ? 1.5 : 0, borderColor: colors.accent }} />
                  </Pressable>
                )
              })}
            </ScrollView>
            <Text variant="captionStrong" style={{ fontVariant: ['tabular-nums'] }}>
              {sets.done}/{sets.total} <Text variant="caption" tone="muted">sets</Text>
            </Text>
          </View>
        )}

        {volume.planned > 0 || volume.done > 0 ? (
          <View style={{ gap: space(1.5) }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
              <Text variant="label" tone="muted">Volume</Text>
              <Text variant="captionStrong" style={{ fontVariant: ['tabular-nums'] }}>
                {Math.round(volume.done).toLocaleString()} {volume.unit}
                {volume.planned > volume.done ? <Text variant="caption" tone="faint">{` / ${Math.round(volume.planned).toLocaleString()}`}</Text> : null}
              </Text>
            </View>
            <View style={{ height: 6, borderRadius: radius.pill, backgroundColor: colors.surface2, overflow: 'hidden' }}>
              <View style={{ height: 6, width: `${pct * 100}%`, borderRadius: radius.pill, backgroundColor: colors.accent }} />
            </View>
          </View>
        ) : null}
      </View>
    </View>
  )
}
