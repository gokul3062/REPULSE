import { Ionicons } from '@expo/vector-icons'
import { useState } from 'react'
import { View } from 'react-native'
import { Button, Card, ErrorText, Input, Text } from '@/components/ui'
import { errorMessage } from '@/lib/errors'
import { colors, hues, radius, space } from '@/theme'
import { useSaveSteps, useTodaySteps } from '../hooks'
import { AUTO_STEPS_SOURCE_LABEL } from '../autoSteps'

const DAILY_GOAL = 10_000

export function StepsCard() {
  const { data: today } = useTodaySteps()
  const save = useSaveSteps()
  const [value, setValue] = useState('')
  const steps = today?.steps ?? 0
  const pct = Math.min(1, steps / DAILY_GOAL)

  const [seededFrom, setSeededFrom] = useState<typeof today>()
  if (today && today !== seededFrom) {
    setSeededFrom(today)
    setValue(String(today.steps))
  }

  return (
    <Card style={{ gap: space(3) }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(2) }}>
          <Ionicons name="footsteps" size={18} color={hues.steps} />
          <Text variant="heading">Today’s steps</Text>
        </View>
        {today && <Text variant="caption" tone="muted">{today.source === 'manual' ? 'manual' : today.source === 'shortcut' ? 'iPhone Shortcut' : `auto · ${AUTO_STEPS_SOURCE_LABEL || 'phone'}`}</Text>}
      </View>
      <Text variant="display" style={{ fontVariant: ['tabular-nums'] }}>{steps.toLocaleString()}</Text>
      <View style={{ height: 8, borderRadius: radius.pill, backgroundColor: colors.surface3, overflow: 'hidden' }}>
        <View style={{ width: `${pct * 100}%`, height: '100%', backgroundColor: hues.steps, borderRadius: radius.pill }} />
      </View>
      <Text variant="caption" tone="muted">{Math.round(pct * 100)}% of {DAILY_GOAL.toLocaleString()} goal</Text>
      <View style={{ flexDirection: 'row', gap: space(2), alignItems: 'flex-end' }}>
        <View style={{ flex: 1 }}>
          <Input placeholder="Enter steps" keyboardType="number-pad" value={value} onChangeText={setValue} maxLength={6} />
        </View>
        <Button title="Save" variant="secondary" loading={save.isPending} disabled={!value} onPress={() => save.mutate(Number(value))} />
      </View>
      <ErrorText error={save.error ? errorMessage(save.error) : null} />
    </Card>
  )
}
