import { Pressable, View } from 'react-native'
import { OptionCard, Text } from '@/components/ui'
import { haptics } from '@/lib/haptics'
import { colors, radius, space } from '@/theme'
import { StepTitle } from '../components/StepTitle'
import { TIMES, WEEKDAYS } from '../options'
import type { DraftApi } from '../useOnboardingDraft'

export function StepSchedule({ draft, set, toggle }: DraftApi) {
  return (
    <View style={{ gap: space(4) }}>
      <StepTitle eyebrow="Your schedule" title="How often will you train?" subtitle="Streaks follow your schedule, so rest days never break them." />
      <View style={{ gap: space(2) }}>
        <Text variant="label" tone="muted">Workouts per week</Text>
        <View style={{ flexDirection: 'row', gap: space(1.5) }}>
          {[1, 2, 3, 4, 5, 6, 7].map((n) => {
            const active = draft.daysPerWeek === n
            return (
              <Pressable
                key={n}
                onPress={() => {
                  haptics.tap()
                  set({ daysPerWeek: n })
                }}
                style={{ flex: 1, aspectRatio: 1, maxWidth: 56, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', backgroundColor: active ? colors.accent : colors.surface, borderWidth: 1.5, borderColor: active ? colors.accent : colors.border }}
              >
                <Text variant="heading" tone={active ? 'onAccent' : 'default'}>{n}</Text>
              </Pressable>
            )
          })}
        </View>
      </View>
      <View style={{ gap: space(2) }}>
        <Text variant="label" tone="muted">Rest days</Text>
        <View style={{ flexDirection: 'row', gap: space(1.5) }}>
          {WEEKDAYS.map((d, i) => {
            const rest = draft.restDays.includes(i)
            return (
              <Pressable
                key={d}
                onPress={() => {
                  haptics.tap()
                  toggle('restDays', i)
                }}
                style={{ flex: 1, paddingVertical: space(2.5), borderRadius: radius.sm, alignItems: 'center', backgroundColor: rest ? colors.surface3 : colors.surface, borderWidth: 1.5, borderColor: rest ? colors.muted : colors.border }}
              >
                <Text variant="caption" tone={rest ? 'default' : 'muted'} style={{ fontWeight: '700' }}>{d}</Text>
              </Pressable>
            )
          })}
        </View>
      </View>
      <View style={{ gap: space(2) }}>
        <Text variant="label" tone="muted">Preferred time</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space(2) }}>
          {TIMES.map((t) => (
            <OptionCard key={t.value} compact title={t.title} subtitle={t.subtitle} icon={t.icon} selected={draft.preferredTime === t.value} onPress={() => set({ preferredTime: t.value })} />
          ))}
        </View>
      </View>
    </View>
  )
}
