import { Ionicons } from '@expo/vector-icons'
import { useState } from 'react'
import { Pressable, View } from 'react-native'
import { LineChart } from '@/components/charts'
import { Button, Card, Chip, ErrorText, Input, Text } from '@/components/ui'
import { useUnits } from '@/features/workouts/units'
import { errorMessage } from '@/lib/errors'
import { colors, space } from '@/theme'
import { fmtShort, parseDate } from '../calc'
import { useCreateMeasurementCategory, useDeleteMeasurementCategory, useMeasurementCategories, useMeasurements, useSaveMeasurement } from '../hooks'
import type { BodyMetric, MeasurementCategory } from '../types'
import { fmt1, parseDecimal, SectionHeader } from './bits'

const PRESETS = ['Waist', 'Chest', 'Arm', 'Hips']

/** Body fat (from the weight log) + member-defined measurements, each with its own mini chart. */
export function Measurements({ entries, today }: { entries: BodyMetric[]; today: string }) {
  const units = useUnits()
  const { data: categories = [] } = useMeasurementCategories()
  const { data: values = [] } = useMeasurements()
  const create = useCreateMeasurementCategory()
  const [name, setName] = useState('')
  const [unit, setUnit] = useState('')
  const lengthUnit = units.metric ? 'cm' : 'in'
  const have = new Set(categories.map((c) => c.name.toLowerCase()))
  const fat = entries.filter((e) => e.body_fat_pct != null).map((e) => ({ x: parseDate(e.measured_on).getTime(), y: e.body_fat_pct!, d: e.measured_on }))

  return (
    <View style={{ gap: space(3) }}>
      <SectionHeader title="Measurements" caption="Tape doesn’t lie. Track what matters to you." />
      <MiniTrend title="Body fat" unit="%" points={fat} empty="Add body fat % with a weight entry to see the trend." />
      {categories.map((c) => (
        <MeasurementCard key={c.id} category={c} points={values.filter((v) => v.category_id === c.id).map((v) => ({ x: parseDate(v.measured_on).getTime(), y: v.value, d: v.measured_on }))} today={today} />
      ))}
      <Card style={{ gap: space(3) }}>
        <Text variant="captionStrong" tone="muted">Add a measurement</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space(2) }}>
          {PRESETS.filter((p) => !have.has(p.toLowerCase())).map((p) => (
            <Chip key={p} label={`+ ${p}`} selected={false} onPress={() => create.mutate({ name: p, unit: lengthUnit })} />
          ))}
        </View>
        <View style={{ flexDirection: 'row', gap: space(2), alignItems: 'flex-end' }}>
          <View style={{ flex: 2 }}>
            <Input placeholder="Custom (e.g. Thigh)" value={name} onChangeText={setName} maxLength={40} />
          </View>
          <View style={{ flex: 1 }}>
            <Input placeholder={lengthUnit} value={unit} onChangeText={setUnit} maxLength={12} autoCapitalize="none" />
          </View>
          <Button
            variant="secondary"
            title="Add"
            disabled={!name.trim()}
            loading={create.isPending}
            onPress={() => create.mutate({ name, unit: unit.trim() || lengthUnit }, { onSuccess: () => { setName(''); setUnit('') } })}
          />
        </View>
        <ErrorText error={create.error ? errorMessage(create.error) : null} />
      </Card>
    </View>
  )
}

type Pt = { x: number; y: number; d: string }

function MiniTrend({ title, unit, points, empty, children, onDelete }: { title: string; unit: string; points: Pt[]; empty: string; children?: React.ReactNode; onDelete?: () => void }) {
  const last = points[points.length - 1]
  const first = points[0]
  const delta = last && first && last !== first ? last.y - first.y : null
  return (
    <Card style={{ gap: space(2) }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(2) }}>
        <Text variant="heading" style={{ flex: 1 }}>{title}</Text>
        {last && (
          <Text variant="bodyStrong">
            {fmt1(last.y)} {unit}
          </Text>
        )}
        {onDelete && (
          <Pressable accessibilityLabel={`Remove ${title}`} onPress={onDelete} hitSlop={10}>
            <Ionicons name="trash-outline" size={16} color={colors.faint} />
          </Pressable>
        )}
      </View>
      {points.length >= 2 ? (
        <>
          <LineChart points={points} height={70} formatY={(v) => fmt1(v)} />
          <Text variant="caption" tone="muted">
            {delta != null && `${delta > 0 ? '+' : delta < 0 ? '−' : '±'}${fmt1(Math.abs(delta))} ${unit} since ${fmtShort(first.d)}`}
          </Text>
        </>
      ) : (
        <Text variant="caption" tone="muted">{points.length === 1 ? `One reading on ${fmtShort(points[0].d)}. Add another to see a trend.` : empty}</Text>
      )}
      {children}
    </Card>
  )
}

function MeasurementCard({ category, points, today }: { category: MeasurementCategory; points: Pt[]; today: string }) {
  const save = useSaveMeasurement()
  const del = useDeleteMeasurementCategory()
  const [value, setValue] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [confirm, setConfirm] = useState(false)
  const submit = () => {
    const v = parseDecimal(value)
    if (!Number.isFinite(v) || v <= 0 || v >= 100000) return setError('Enter a positive number.')
    setError(null)
    save.mutate({ category_id: category.id, measured_on: today, value: Math.round(v * 100) / 100 }, { onSuccess: () => setValue(''), onError: (e) => setError(errorMessage(e)) })
  }
  return (
    <MiniTrend title={category.name} unit={category.unit} points={points} empty="No readings yet. Add today’s below." onDelete={() => setConfirm((c) => !c)}>
      {confirm && (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(2) }}>
          <Text variant="caption" tone="danger" style={{ flex: 1 }}>Remove {category.name} and all its readings?</Text>
          <Button size="sm" variant="ghost" title="Keep" onPress={() => setConfirm(false)} />
          <Button size="sm" variant="danger" title="Remove" loading={del.isPending} onPress={() => del.mutate(category.id)} />
        </View>
      )}
      <View style={{ flexDirection: 'row', gap: space(2), alignItems: 'flex-end' }}>
        <View style={{ flex: 1 }}>
          <Input placeholder={`Today (${category.unit})`} keyboardType="decimal-pad" value={value} onChangeText={setValue} maxLength={8} />
        </View>
        <Button variant="secondary" title="Save" disabled={!value.trim()} loading={save.isPending} onPress={submit} />
      </View>
      <ErrorText error={error} />
    </MiniTrend>
  )
}
