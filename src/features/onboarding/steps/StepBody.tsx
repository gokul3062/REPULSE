import { View } from 'react-native'
import { Input, Segmented, Text } from '@/components/ui'
import { space } from '@/theme'
import { StepTitle } from '../components/StepTitle'
import type { DraftApi } from '../useOnboardingDraft'

export function StepBody({ draft, set }: DraftApi) {
  const metric = draft.units === 'metric'
  return (
    <View style={{ gap: space(4) }}>
      <StepTitle eyebrow="Body & units" title="A few optional details" subtitle="Only you can see these. Skip anything you like." />
      <Segmented value={draft.units} onChange={(units) => set({ units, height: '', weight: '' })} options={[{ value: 'metric', label: 'Metric (kg, cm)' }, { value: 'imperial', label: 'Imperial (lb, in)' }]} />
      <View style={{ flexDirection: 'row', gap: space(3) }}>
        <View style={{ flex: 1 }}>
          <Input label={metric ? 'Height (cm)' : 'Height (in)'} value={draft.height} onChangeText={(v) => set({ height: v.replace(/[^0-9.]/g, '') })} keyboardType="decimal-pad" maxLength={5} />
        </View>
        <View style={{ flex: 1 }}>
          <Input label={metric ? 'Weight (kg)' : 'Weight (lb)'} value={draft.weight} onChangeText={(v) => set({ weight: v.replace(/[^0-9.]/g, '') })} keyboardType="decimal-pad" maxLength={5} />
        </View>
      </View>
      <Input label="Date of birth (YYYY-MM-DD)" value={draft.dateOfBirth} onChangeText={(v) => set({ dateOfBirth: v.replace(/[^0-9-]/g, '') })} placeholder="1998-04-21" maxLength={10} keyboardType="numbers-and-punctuation" />
      <Text variant="caption" tone="faint">Stored privately. Never shown to your squad.</Text>
    </View>
  )
}
