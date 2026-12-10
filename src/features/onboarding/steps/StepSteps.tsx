import { View } from 'react-native'
import Animated, { FadeInDown } from 'react-native-reanimated'
import { OptionCard } from '@/components/ui'
import { space } from '@/theme'
import { StepTitle } from '../components/StepTitle'
import { STEP_GOALS } from '../options'
import type { DraftApi } from '../useOnboardingDraft'

const LABEL: Record<number, string> = { 5000: 'Easy start', 7500: 'Getting there', 10000: 'The classic', 12500: 'Ambitious', 15000: 'Beast mode' }

export function StepSteps({ draft, set }: DraftApi) {
  return (
    <View style={{ gap: space(3) }}>
      <StepTitle eyebrow="Daily steps" title="Pick a daily step goal" subtitle="You can change it any time." />
      {STEP_GOALS.map((g, i) => (
        <Animated.View key={g} entering={FadeInDown.delay(i * 50)}>
          <OptionCard title={`${g.toLocaleString()} steps`} subtitle={LABEL[g]} icon="footsteps" selected={draft.dailyStepGoal === g} onPress={() => set({ dailyStepGoal: g })} />
        </Animated.View>
      ))}
    </View>
  )
}
