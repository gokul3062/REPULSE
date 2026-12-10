import { View } from 'react-native'
import Animated, { FadeInDown } from 'react-native-reanimated'
import { OptionCard, Text } from '@/components/ui'
import { space } from '@/theme'
import { StepTitle } from '../components/StepTitle'
import { ACTIVITY, EXPERIENCE } from '../options'
import type { DraftApi } from '../useOnboardingDraft'

export function StepActivity({ draft, set }: DraftApi) {
  return (
    <View style={{ gap: space(3) }}>
      <StepTitle eyebrow="Where you are now" title="How active are you right now?" subtitle="No judgement – this sets a starting point." />
      {ACTIVITY.map((a, i) => (
        <Animated.View key={a.value} entering={FadeInDown.delay(i * 50)}>
          <OptionCard title={a.title} subtitle={a.subtitle} icon={a.icon} selected={draft.activityLevel === a.value} onPress={() => set({ activityLevel: a.value })} />
        </Animated.View>
      ))}
      <Text variant="heading" style={{ marginTop: space(4) }}>Training experience</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space(2) }}>
        {EXPERIENCE.map((e) => (
          <OptionCard key={e.value} compact title={e.title} subtitle={e.subtitle} selected={draft.experienceLevel === e.value} onPress={() => set({ experienceLevel: e.value })} />
        ))}
      </View>
    </View>
  )
}
