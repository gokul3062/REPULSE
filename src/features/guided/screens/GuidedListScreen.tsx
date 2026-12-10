import { Ionicons } from '@expo/vector-icons'
import { router } from 'expo-router'
import { useState } from 'react'
import { Pressable, ScrollView, View } from 'react-native'
import Animated, { FadeInDown } from 'react-native-reanimated'
import { Button, Card, Chip, Text } from '@/components/ui'
import { Screen } from '@/components/layout/Screen'
import { formatDuration } from '@/features/workouts/calories'
import { haptics } from '@/lib/haptics'
import { colors, radius, space } from '@/theme'
import { BackHeader } from '@/features/plans/components/BackHeader'
import { ROUTINES, routineProgram, TIMER_MODES, timerProgram, totalSeconds, type TimerConfig, type TimerMode } from '../routines'

const LABELS: Record<keyof TimerConfig, { label: string; step: number; unit: string }> = {
  work: { label: 'Work', step: 5, unit: 's' },
  rest: { label: 'Rest', step: 5, unit: 's' },
  rounds: { label: 'Rounds', step: 1, unit: '' },
  minutes: { label: 'Minutes', step: 1, unit: 'min' },
}

/** /workout/guided – follow-along home routines + interval timers (Tabata, HIIT, EMOM, AMRAP, custom). */
export function GuidedListScreen() {
  const [mode, setMode] = useState<TimerMode>('tabata')
  const def = TIMER_MODES.find((m) => m.mode === mode)!
  const [configs, setConfigs] = useState<Record<TimerMode, TimerConfig>>(() => Object.fromEntries(TIMER_MODES.map((m) => [m.mode, m.defaults])) as Record<TimerMode, TimerConfig>)
  const cfg = configs[mode]
  const preview = timerProgram(mode, cfg)

  const bump = (key: keyof TimerConfig, dir: 1 | -1) => {
    haptics.tap()
    setConfigs((c) => {
      const min = key === 'rest' ? 0 : key === 'work' ? 5 : 1
      const max = key === 'rounds' ? 50 : key === 'minutes' ? 60 : 600
      const v = Math.min(max, Math.max(min, c[mode][key] + dir * LABELS[key].step))
      return { ...c, [mode]: { ...c[mode], [key]: v } }
    })
  }

  return (
    <Screen>
      <BackHeader eyebrow="No gym needed" title="Guided workouts" />

      <Text variant="label" tone="muted">Follow along</Text>
      {ROUTINES.map((r, i) => (
        <Animated.View key={r.id} entering={FadeInDown.delay(i * 50).springify()}>
          <Pressable
            onPress={() => router.push(`/workout/guided/${r.id}`)}
            style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: space(3), padding: space(4), borderRadius: radius.lg, borderWidth: 1, borderColor: pressed ? colors.accent : colors.border, backgroundColor: pressed ? colors.surface2 : colors.surface })}
          >
            <View style={{ width: 52, height: 52, borderRadius: 16, backgroundColor: colors.accentDim, alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name={r.icon} size={24} color={colors.accent} />
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <Text variant="heading">{r.name}</Text>
              <Text variant="caption" tone="muted">
                {r.moves.length} moves · {r.work}s{r.rest ? ` on / ${r.rest}s off` : ' each'} · {formatDuration(totalSeconds(routineProgram(r)))}
              </Text>
              <Text variant="caption" tone="faint" numberOfLines={2}>{r.tagline}</Text>
            </View>
            <Ionicons name="play-circle" size={30} color={colors.accent} />
          </Pressable>
        </Animated.View>
      ))}

      <Text variant="label" tone="muted" style={{ marginTop: space(2) }}>Interval timers</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space(2) }}>
        {TIMER_MODES.map((m) => <Chip key={m.mode} label={m.name} selected={mode === m.mode} onPress={() => setMode(m.mode)} />)}
      </ScrollView>
      <Card style={{ gap: space(4) }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(3) }}>
          <Ionicons name={def.icon} size={22} color={colors.accent} />
          <Text tone="muted" style={{ flex: 1 }}>{def.blurb}</Text>
        </View>
        {def.edit.length > 0 && (
          <View style={{ flexDirection: 'row', gap: space(2) }}>
            {def.edit.map((key) => (
              <View key={key} style={{ flex: 1, alignItems: 'center', gap: space(1), padding: space(2), borderRadius: radius.md, backgroundColor: colors.surface2 }}>
                <Text variant="label" tone="muted">{LABELS[key].label}</Text>
                <Text variant="number">{cfg[key]}<Text variant="caption" tone="muted">{LABELS[key].unit ? ` ${LABELS[key].unit}` : ''}</Text></Text>
                <View style={{ flexDirection: 'row', gap: space(2) }}>
                  <StepBtn icon="remove" label={`Less ${LABELS[key].label}`} onPress={() => bump(key, -1)} />
                  <StepBtn icon="add" label={`More ${LABELS[key].label}`} onPress={() => bump(key, 1)} />
                </View>
              </View>
            ))}
          </View>
        )}
        <Text variant="caption" tone="faint">Total {formatDuration(totalSeconds(preview))} incl. 10 s to get ready</Text>
        <Button
          title={`Start ${def.name}`}
          icon={<Ionicons name="play" size={18} color={colors.accentText} />}
          onPress={() => router.push({ pathname: '/workout/guided/[routine]', params: { routine: 'timer', mode, work: String(cfg.work), rest: String(cfg.rest), rounds: String(cfg.rounds), minutes: String(cfg.minutes) } })}
        />
      </Card>
    </Screen>
  )
}

function StepBtn({ icon, label, onPress }: { icon: 'add' | 'remove'; label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityLabel={label} onPress={onPress} hitSlop={4} style={({ pressed }) => ({ width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: pressed ? colors.surface3 : colors.bgElevated, borderWidth: 1, borderColor: colors.border })}>
      <Ionicons name={icon} size={18} color={colors.text} />
    </Pressable>
  )
}
