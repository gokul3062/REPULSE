import { View } from 'react-native'
import Animated, { FadeInDown } from 'react-native-reanimated'
import { OptionCard } from '@/components/ui'
import { space } from '@/theme'
import { StepTitle } from '../components/StepTitle'
import { GOALS } from '../options'
import type { DraftApi } from '../useOnboardingDraft'

export function StepGoal({ draft, set }: DraftApi) {
  return (
    <View style={{ gap: space(3) }}>
      <StepTitle eyebrow="Your goal" title="What are you training for?" subtitle="Pick the one that matters most right now." />
      {GOALS.map((g, i) => (
        <Animated.View key={g.value} entering={FadeInDown.delay(i * 50)}>
          <OptionCard title={g.title} subtitle={g.subtitle} icon={g.icon} selected={draft.goal === g.value} onPress={() => set({ goal: g.value })} />
        </Animated.View>
      ))}
    </View>
  )
}
