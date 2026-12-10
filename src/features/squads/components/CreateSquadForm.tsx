import { useState } from 'react'
import { View } from 'react-native'
import { Button, Card, ErrorText, Input, Text } from '@/components/ui'
import { errorMessage } from '@/lib/errors'
import { space } from '@/theme'
import { useCreateSquad } from '../hooks'

const num = (v: string, min: number, max: number, fallback: number) => Math.min(max, Math.max(min, Number(v) || fallback))

/** Founder-only squad creation (§5B). Visibility is always private in Phase 1. */
export function CreateSquadForm({ onCreated, initiallyOpen = false }: { onCreated?: (squadId: string) => void; initiallyOpen?: boolean }) {
  const [open, setOpen] = useState(initiallyOpen)
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [maxMembers, setMaxMembers] = useState('12')
  const [workoutTarget, setWorkoutTarget] = useState('4')
  const [stepTarget, setStepTarget] = useState('50000')
  const [rules, setRules] = useState('')
  const create = useCreateSquad()

  if (!open) return <Button variant="secondary" title="+ Create a new squad" onPress={() => setOpen(true)} />

  async function submit() {
    const squad = await create.mutateAsync({
      name,
      description,
      maxMembers: num(maxMembers, 2, 500, 12),
      weeklyWorkoutTarget: num(workoutTarget, 1, 7, 4),
      weeklyStepTarget: num(stepTarget, 0, 1_000_000, 50000),
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone ?? 'Asia/Kolkata',
      rules,
    })
    setOpen(false)
    setName('')
    onCreated?.(squad.id)
  }

  return (
    <Card style={{ gap: space(4) }}>
      <Text variant="heading">Create a squad</Text>
      <Input label="Squad name" value={name} onChangeText={setName} maxLength={40} placeholder="Iron Wolves" />
      <Input label="Description (optional)" value={description} onChangeText={setDescription} maxLength={500} multiline style={{ minHeight: 80, paddingTop: space(3) }} />
      <View style={{ flexDirection: 'row', gap: space(3) }}>
        <View style={{ flex: 1 }}><Input label="Max members" value={maxMembers} onChangeText={setMaxMembers} keyboardType="number-pad" maxLength={3} /></View>
        <View style={{ flex: 1 }}><Input label="Workouts / week" value={workoutTarget} onChangeText={setWorkoutTarget} keyboardType="number-pad" maxLength={1} /></View>
      </View>
      <Input label="Weekly step target (per member)" value={stepTarget} onChangeText={setStepTarget} keyboardType="number-pad" maxLength={7} />
      <Input label="Squad rules (optional)" value={rules} onChangeText={setRules} maxLength={2000} multiline placeholder="e.g. Post before 10pm. Rest days are fine – just say so." style={{ minHeight: 80, paddingTop: space(3) }} />
      <Text variant="caption" tone="faint">Squads are private. Members join only through invitation links.</Text>
      <ErrorText error={create.error ? errorMessage(create.error) : null} />
      <View style={{ flexDirection: 'row', gap: space(2) }}>
        <Button style={{ flex: 1 }} title="Create squad" loading={create.isPending} disabled={name.trim().length < 2} onPress={submit} />
        <Button variant="ghost" title="Cancel" onPress={() => setOpen(false)} />
      </View>
    </Card>
  )
}
