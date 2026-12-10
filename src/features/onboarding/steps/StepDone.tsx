import { View } from 'react-native'
import Animated, { FadeInDown } from 'react-native-reanimated'
import { SuccessRing } from '@/components/motion/SuccessRing'
import { Card, Text } from '@/components/ui'
import { space } from '@/theme'
import { GOALS } from '../options'
import type { OnboardingDraft } from '../useOnboardingDraft'

export function StepDone({ draft }: { draft: OnboardingDraft }) {
  const goal = GOALS.find((g) => g.value === draft.goal)?.title
  const rows = [
    ['Goal', goal ?? '—'],
    ['Workouts / week', String(draft.daysPerWeek)],
    ['Daily steps', draft.dailyStepGoal.toLocaleString()],
    ['Training', draft.workouts.slice(0, 3).join(', ') || '—'],
  ]
  return (
    <View style={{ alignItems: 'center', gap: space(5), paddingTop: space(6) }}>
      <SuccessRing />
      <Text variant="display" style={{ textAlign: 'center' }}>You’re all set,{'\n'}{draft.displayName.split(' ')[0] || 'athlete'}.</Text>
      <Animated.View entering={FadeInDown.delay(500)} style={{ width: '100%' }}>
        <Card style={{ gap: space(3) }}>
          {rows.map(([k, v]) => (
            <View key={k} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: space(3) }}>
              <Text tone="muted">{k}</Text>
              <Text variant="bodyStrong" style={{ flexShrink: 1, textAlign: 'right' }}>{v}</Text>
            </View>
          ))}
        </Card>
      </Animated.View>
    </View>
  )
}
