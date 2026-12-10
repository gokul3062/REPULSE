import { useState } from 'react'
import { View } from 'react-native'
import { Button, Card, ErrorText, Input, Text } from '@/components/ui'
import { useUnits } from '@/features/workouts/units'
import { errorMessage } from '@/lib/errors'
import { space } from '@/theme'
import { useDeleteBodyMetric, useSaveBodyMetric } from '../hooks'
import type { BodyMetric } from '../types'
import { DateStepper, fmt1, parseDecimal } from './bits'

export interface WeightDraft {
  measured_on: string
  weight: string
  bodyFat: string
  note: string
}

export const emptyDraft = (today: string): WeightDraft => ({ measured_on: today, weight: '', bodyFat: '', note: '' })

export function draftFrom(e: BodyMetric, toKg: number): WeightDraft {
  return { measured_on: e.measured_on, weight: fmt1(e.weight_kg / toKg).replace(/,/g, ''), bodyFat: e.body_fat_pct != null ? String(e.body_fat_pct) : '', note: e.note ?? '' }
}

/** Add or edit the entry for one day (units-aware; stored in kg). */
export function WeightForm({ draft, onDraft, entries, today, onDone }: { draft: WeightDraft; onDraft: (d: WeightDraft) => void; entries: BodyMetric[]; today: string; onDone: () => void }) {
  const units = useUnits()
  const save = useSaveBodyMetric()
  const remove = useDeleteBodyMetric()
  const [error, setError] = useState<string | null>(null)
  const existing = entries.find((e) => e.measured_on === draft.measured_on)

  async function submit() {
    setError(null)
    const w = parseDecimal(draft.weight)
    const kg = Math.round(w * units.toKg * 10) / 10
    if (!Number.isFinite(w) || kg < 20 || kg > 400) return setError(`Enter a weight between ${Math.ceil(20 / units.toKg)} and ${Math.floor(400 / units.toKg)} ${units.weightUnit}.`)
    const bf = draft.bodyFat.trim() ? parseDecimal(draft.bodyFat) : null
    if (bf != null && (!Number.isFinite(bf) || bf < 2 || bf > 75)) return setError('Body fat should be between 2 and 75 %.')
    try {
      await save.mutateAsync({ measured_on: draft.measured_on, weight_kg: kg, body_fat_pct: bf == null ? null : Math.round(bf * 10) / 10, note: draft.note.trim() || null })
      onDone()
    } catch (e) {
      setError(errorMessage(e))
    }
  }

  return (
    <Card style={{ gap: space(3) }}>
      <Text variant="heading">{existing ? 'Edit entry' : 'Log your weight'}</Text>
      <DateStepper value={draft.measured_on} today={today} onChange={(d) => onDraft({ ...draft, measured_on: d })} />
      <View style={{ flexDirection: 'row', gap: space(3) }}>
        <View style={{ flex: 1 }}>
          <Input label={`Weight (${units.weightUnit})`} placeholder={units.metric ? '72.5' : '160'} keyboardType="decimal-pad" value={draft.weight} onChangeText={(t) => onDraft({ ...draft, weight: t })} maxLength={6} />
        </View>
        <View style={{ flex: 1 }}>
          <Input label="Body fat % (optional)" placeholder="18" keyboardType="decimal-pad" value={draft.bodyFat} onChangeText={(t) => onDraft({ ...draft, bodyFat: t })} maxLength={4} />
        </View>
      </View>
      <Input label="Note (optional)" placeholder="Morning, after coffee…" value={draft.note} onChangeText={(t) => onDraft({ ...draft, note: t })} maxLength={280} />
      {existing && <Text variant="caption" tone="muted">Saving replaces the entry for this day.</Text>}
      <ErrorText error={error} />
      <Button title={existing ? 'Update entry' : 'Save entry'} loading={save.isPending} disabled={!draft.weight.trim()} onPress={submit} />
      {existing && (
        <Button
          variant="danger"
          size="sm"
          title="Delete this entry"
          loading={remove.isPending}
          onPress={() => remove.mutate(existing.id, { onSuccess: onDone, onError: (e) => setError(errorMessage(e)) })}
        />
      )}
      <Text variant="caption" tone="faint">Only you can see your body data. Your latest entry updates your profile weight, which powers calorie estimates.</Text>
    </Card>
  )
}
