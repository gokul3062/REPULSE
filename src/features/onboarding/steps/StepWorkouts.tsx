import { View } from 'react-native'
import { Chip } from '@/components/ui'
import { space } from '@/theme'
import { StepTitle } from '../components/StepTitle'
import { WORKOUT_TYPES } from '../options'
import type { DraftApi } from '../useOnboardingDraft'

export function StepWorkouts({ draft, toggle }: DraftApi) {
  return (
    <View style={{ gap: space(4) }}>
      <StepTitle eyebrow="Your training" title="What do you usually do?" subtitle="Pick everything that applies." />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space(2) }}>
        {WORKOUT_TYPES.map((w) => (
          <Chip key={w} label={w} selected={draft.workouts.includes(w)} onPress={() => toggle('workouts', w)} />
        ))}
      </View>
    </View>
  )
}
