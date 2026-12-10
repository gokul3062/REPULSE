import { useState } from 'react'
import { View } from 'react-native'
import { Button, Chip, ErrorText, Input, Segmented, Text } from '@/components/ui'
import { Sheet } from '@/features/home/components/Sheet'
import { localDate } from '@/lib/dates'
import { errorMessage } from '@/lib/errors'
import { haptics } from '@/lib/haptics'
import { useNow } from '@/lib/useNow'
import { space } from '@/theme'
import { addDays, shortDay } from '../format'
import { useCreateSquadChallenge } from '../hooks'
import type { ChallengeMetric, ChallengeScope } from '../types'

/** Sensible starting targets per metric and scope for a 7-day window (scaled by length). */
const SUGGESTED: Record<ChallengeMetric, { per_member: number; squad_total: number }> = {
  workouts: { per_member: 3, squad_total: 12 },
  minutes: { per_member: 120, squad_total: 600 },
  steps: { per_member: 50000, squad_total: 250000 },
}
const LENGTHS = [7, 14, 30] as const
type Start = 'today' | 'tomorrow' | 'monday'

/** Admin-only sheet (RLS enforces it): name, metric, per-member or squad-total target, start and length. */
export function CreateChallengeSheet({ squadId, visible, onClose, onCreated }: { squadId: string; visible: boolean; onClose: () => void; onCreated?: (id: string) => void }) {
  return (
    <Sheet visible={visible} onClose={onClose} title="New squad challenge">
      {visible && <ChallengeForm squadId={squadId} onClose={onClose} onCreated={onCreated} />}
    </Sheet>
  )
}

/** Mounted only while the sheet is open, so the shared clock isn't ticking in the background. */
function ChallengeForm({ squadId, onClose, onCreated }: { squadId: string; onClose: () => void; onCreated?: (id: string) => void }) {
  const now = useNow()
  const create = useCreateSquadChallenge()
  const [name, setName] = useState('')
  const [metric, setMetric] = useState<ChallengeMetric>('workouts')
  const [scope, setScope] = useState<ChallengeScope>('per_member')
  const [length, setLength] = useState<(typeof LENGTHS)[number]>(7)
  const [start, setStart] = useState<Start>('today')
  const [target, setTarget] = useState('')

  const today = localDate(new Date(now))
  const dow = (new Date(now).getDay() + 6) % 7 // Monday = 0
  const startsOn = start === 'today' ? today : start === 'tomorrow' ? addDays(today, 1) : addDays(today, 7 - dow)
  const endsOn = addDays(startsOn, length - 1)
  const suggested = Math.round((SUGGESTED[metric][scope] * length) / 7)
  const value = target.trim() ? Number(target) : suggested
  const valid = name.trim().length >= 3 && Number.isInteger(value) && value >= 1 && value <= 10_000_000
  const unit = metric === 'workouts' ? 'workouts' : metric === 'minutes' ? 'minutes' : 'steps'

  async function submit() {
    if (!valid) return
    const id = await create.mutateAsync({ squadId, name, metric, scope, target: value, startsOn, endsOn })
    haptics.success()
    setName('')
    setTarget('')
    onClose()
    onCreated?.(id)
  }

  return (
    <>
      <Input label="Name" placeholder="e.g. December dash" value={name} onChangeText={setName} maxLength={60} />

      <View style={{ gap: space(2) }}>
        <Text variant="label" tone="muted">What counts</Text>
        <Segmented<ChallengeMetric>
          options={[
            { value: 'workouts', label: 'Workouts' },
            { value: 'minutes', label: 'Minutes' },
            { value: 'steps', label: 'Steps' },
          ]}
          value={metric}
          onChange={(m) => {
            setMetric(m)
            setTarget('')
          }}
        />
        <Segmented<ChallengeScope>
          options={[
            { value: 'per_member', label: 'Each member' },
            { value: 'squad_total', label: 'Squad total' },
          ]}
          value={scope}
          onChange={(s) => {
            setScope(s)
            setTarget('')
          }}
        />
      </View>

      <Input
        label={scope === 'per_member' ? `Target per member (${unit})` : `Squad target (${unit})`}
        placeholder={String(suggested)}
        keyboardType="number-pad"
        value={target}
        onChangeText={(t) => setTarget(t.replace(/[^0-9]/g, ''))}
        maxLength={8}
      />

      <View style={{ gap: space(2) }}>
        <Text variant="label" tone="muted">When</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space(2) }}>
          <Chip label="Today" selected={start === 'today'} onPress={() => setStart('today')} />
          <Chip label="Tomorrow" selected={start === 'tomorrow'} onPress={() => setStart('tomorrow')} />
          <Chip label="Next Monday" selected={start === 'monday'} onPress={() => setStart('monday')} />
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space(2) }}>
          {LENGTHS.map((l) => (
            <Chip key={l} label={`${l} days`} selected={length === l} onPress={() => setLength(l)} />
          ))}
        </View>
        <Text variant="caption" tone="muted">
          {shortDay(startsOn)} – {shortDay(endsOn)} · {scope === 'per_member' ? `everyone aims for ${value.toLocaleString()} ${unit}` : `together you aim for ${value.toLocaleString()} ${unit}`}
        </Text>
      </View>

      <ErrorText error={create.error ? errorMessage(create.error) : null} />
      <Button title="Start challenge" disabled={!valid} loading={create.isPending} onPress={submit} />
    </>
  )
}
