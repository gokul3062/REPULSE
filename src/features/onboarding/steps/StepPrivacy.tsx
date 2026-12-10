import { View } from 'react-native'
import { Card, Input, Text, Toggle } from '@/components/ui'
import { space } from '@/theme'
import { StepTitle } from '../components/StepTitle'
import type { DraftApi } from '../useOnboardingDraft'

export function StepPrivacy({ draft, set }: DraftApi) {
  return (
    <View style={{ gap: space(4) }}>
      <StepTitle eyebrow="Privacy" title="You're in control" subtitle="Health permissions are only requested when you connect a health app – never now." />
      <Card style={{ gap: space(4) }}>
        <Toggle label="Share my steps with my squad" hint="Shows your step totals on squad leaderboards. Raw health data is never shared." value={draft.shareHealth} onChange={(v) => set({ shareHealth: v })} />
      </Card>
      <Input label="Time zone" value={draft.timezone} onChangeText={(v) => set({ timezone: v })} autoCapitalize="none" />
      <Text variant="caption" tone="faint">Detected automatically. Your daily streaks reset at midnight in this time zone.</Text>
    </View>
  )
}
