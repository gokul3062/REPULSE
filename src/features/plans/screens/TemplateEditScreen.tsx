import { Ionicons } from '@expo/vector-icons'
import { router, useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { Pressable, ScrollView, TextInput, View } from 'react-native'
import Animated, { FadeInDown, LinearTransition } from 'react-native-reanimated'
import { Button, Card, Chip, EmptyState, ErrorText, Input, Skeleton, Text, Toggle } from '@/components/ui'
import { Screen } from '@/components/layout/Screen'
import { useMySquads } from '@/features/squads/hooks'
import { ExercisePicker } from '@/features/workouts/components/ExercisePicker'
import { useWorkoutSession, type SessionExercise, type WorkoutSession } from '@/features/workouts/session/store'
import { WORKOUT_CATEGORIES, type WorkoutCategory } from '@/features/workouts/types'
import { useUnits } from '@/features/workouts/units'
import { haptics } from '@/lib/haptics'
import { errorMessage } from '@/lib/errors'
import { colors, fonts, radius, space } from '@/theme'
import { BackHeader } from '../components/BackHeader'
import { estimateMinutes, fromKg } from '../format'
import { useSaveTemplate, useTemplate } from '../hooks'
import type { TemplatePayload, WorkoutTemplate } from '../types'

interface Row {
  key: string
  exercise: SessionExercise['exercise']
  sets: string
  reps: string
  weight: string // user unit
  duration: string // seconds
  rest: string // seconds
  linkNext: boolean // superset with the next row
  progKg: string // user unit
  progPct: string
  progAllReps: boolean
  showProg: boolean
}

interface Draft {
  name: string
  category: WorkoutCategory
  description: string
  minutes: string
  squadId: string | null
  rows: Row[]
}

const s = (n: number | null | undefined) => (n == null ? '' : String(n))

function fromTemplate(t: WorkoutTemplate, toKg: number): Draft {
  return {
    name: t.name,
    category: t.category,
    description: t.description ?? '',
    minutes: s(t.est_minutes),
    squadId: t.squad_id,
    rows: t.exercises.map((e, i) => ({
      key: `t${i}`,
      exercise: { id: e.exercise.id, name: e.exercise.name, muscle_group: e.exercise.muscle_group, tracking: e.exercise.tracking },
      sets: String(e.target_sets),
      reps: s(e.target_reps),
      weight: e.target_weight_kg == null ? '' : String(fromKg(e.target_weight_kg, toKg)),
      duration: s(e.target_duration_sec),
      rest: String(e.rest_sec),
      linkNext: e.superset_group != null && t.exercises[i + 1]?.superset_group === e.superset_group,
      progKg: e.progression_kg == null ? '' : String(fromKg(e.progression_kg, toKg)),
      progPct: s(e.progression_pct),
      progAllReps: e.progression_requires_all_reps,
      showProg: e.progression_kg != null || e.progression_pct != null,
    })),
  }
}

/** "Save as template" from a live/finished session: done sets become the targets. */
function fromSession(w: WorkoutSession): Draft {
  return {
    name: w.templateName ?? `My ${w.category.toLowerCase()} workout`,
    category: w.category,
    description: '',
    minutes: '',
    squadId: null,
    rows: w.exercises.map((e, i) => {
      const done = e.sets.filter((x) => x.done)
      const last = done.at(-1) ?? e.sets.at(-1)
      return {
        key: `s${i}`,
        exercise: e.exercise,
        sets: String(Math.max(1, done.length || e.sets.length)),
        reps: last?.reps || last?.target?.reps || '',
        weight: last?.weight || last?.target?.weight || '',
        duration: last?.duration || last?.target?.duration || '',
        rest: String(e.restSec ?? 90),
        linkNext: e.superset != null && w.exercises[i + 1]?.superset === e.superset,
        progKg: '',
        progPct: '',
        progAllReps: false,
        showProg: false,
      }
    }),
  }
}

const EMPTY: Draft = { name: '', category: 'Strength', description: '', minutes: '', squadId: null, rows: [] }

/** /workout/templates/edit?id=… (edit) · ?fromSession=1 (save current workout) · no params (new). */
export function TemplateEditScreen() {
  const { id, fromSession: fromSessionParam } = useLocalSearchParams<{ id?: string; fromSession?: string }>()
  const units = useUnits()
  const tpl = useTemplate(id ?? '')
  const active = useWorkoutSession()

  if (id && tpl.isLoading && !tpl.data) {
    return (
      <Screen>
        <Skeleton height={32} width="50%" />
        <Skeleton height={52} />
        <Skeleton height={200} />
      </Screen>
    )
  }
  if (id && !tpl.data) {
    return (
      <Screen>
        <BackHeader title="Edit template" />
        <EmptyState title="Template not found" hint="It may have been deleted." />
      </Screen>
    )
  }
  const initial = id && tpl.data ? fromTemplate(tpl.data, units.toKg) : fromSessionParam && active ? fromSession(active) : EMPTY
  return <Editor key={id ?? (fromSessionParam ? 'session' : 'new')} id={id} initial={initial} fromWorkout={!!fromSessionParam && !!active} />
}

function Editor({ id, initial, fromWorkout }: { id?: string; initial: Draft; fromWorkout: boolean }) {
  const units = useUnits()
  const save = useSaveTemplate()
  const { data: squads } = useMySquads()
  const [d, setD] = useState<Draft>(initial)
  const [picking, setPicking] = useState(false)
  const [touched, setTouched] = useState(false)

  const set = (patch: Partial<Draft>) => setD((p) => ({ ...p, ...patch }))
  const setRow = (key: string, patch: Partial<Row>) => setD((p) => ({ ...p, rows: p.rows.map((r) => (r.key === key ? { ...r, ...patch } : r)) }))
  const move = (i: number, dir: -1 | 1) =>
    setD((p) => {
      const j = i + dir
      if (j < 0 || j >= p.rows.length) return p
      const rows = [...p.rows]
      ;[rows[i], rows[j]] = [rows[j], rows[i]]
      return { ...p, rows }
    })
  const removeRow = (key: string) => setD((p) => ({ ...p, rows: p.rows.filter((r) => r.key !== key) }))

  const n = (v: string) => (v.trim() === '' ? null : Number(v))
  const kg = (v: string) => (v.trim() === '' ? null : Math.round(Number(v) * units.toKg * 100) / 100)
  const estimate = estimateMinutes(d.rows.map((r) => ({ target_sets: Number(r.sets) || 1, rest_sec: Number(r.rest) || 0, target_duration_sec: n(r.duration) })))
  const nameError = touched && !d.name.trim() ? 'Give your template a name.' : null

  function payload(): TemplatePayload {
    let group = 0
    const groups: (number | null)[] = []
    d.rows.forEach((r, i) => {
      const prevLinked = i > 0 && d.rows[i - 1].linkNext
      if (prevLinked) groups.push(groups[i - 1])
      else if (r.linkNext && i < d.rows.length - 1) groups.push(++group)
      else groups.push(null)
    })
    return {
      id,
      name: d.name.trim(),
      category: d.category,
      description: d.description.trim() || null,
      est_minutes: n(d.minutes) ?? estimate,
      squad_id: d.squadId,
      exercises: d.rows.map((r, i) => {
        const timed = r.exercise.tracking === 'duration' || r.exercise.tracking === 'distance_duration'
        return {
          exercise_id: r.exercise.id,
          target_sets: Math.min(20, Math.max(1, Number(r.sets) || 1)),
          target_reps: timed ? null : n(r.reps),
          target_weight_kg: r.exercise.tracking === 'weight_reps' ? kg(r.weight) : null,
          target_duration_sec: timed ? n(r.duration) : null,
          rest_sec: Math.min(1800, Math.max(0, Number(r.rest) || 0)),
          superset_group: groups[i],
          progression_kg: r.showProg ? kg(r.progKg) : null,
          progression_pct: r.showProg ? n(r.progPct) : null,
          progression_requires_all_reps: r.showProg && r.progAllReps,
        }
      }),
    }
  }

  async function submit() {
    setTouched(true)
    if (!d.name.trim()) return
    const newId = await save.mutateAsync(payload())
    haptics.success()
    if (id || fromWorkout) router.back()
    else router.replace(`/workout/templates/${newId}`)
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Screen>
        <BackHeader eyebrow={fromWorkout ? 'Save as template' : id ? 'Edit template' : 'New template'} title={d.name.trim() || 'Untitled'} />

        <Input label="Name" placeholder="e.g. Heavy Push" value={d.name} onChangeText={(name) => set({ name })} maxLength={80} />
        <ErrorText error={nameError} />

        <Text variant="label" tone="muted">Type</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space(2) }}>
          {WORKOUT_CATEGORIES.map((c) => <Chip key={c.value} label={c.value} selected={d.category === c.value} onPress={() => set({ category: c.value })} />)}
        </ScrollView>

        <View style={{ flexDirection: 'row', gap: space(3) }}>
          <View style={{ flex: 1 }}>
            <Input label="Minutes" placeholder={estimate ? `~${estimate}` : '45'} keyboardType="number-pad" value={d.minutes} onChangeText={(v) => set({ minutes: v.replace(/[^0-9]/g, '').slice(0, 3) })} />
          </View>
          <View style={{ flex: 2 }}>
            <Input label="Notes" placeholder="Optional" value={d.description} onChangeText={(description) => set({ description })} maxLength={500} />
          </View>
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Text variant="label" tone="muted">Exercises · {d.rows.length}</Text>
          <Text variant="caption" tone="faint">Weights in {units.weightUnit}</Text>
        </View>

        {d.rows.length === 0 && <EmptyState title="No exercises yet" hint="Add exercises and set the target sets, reps and rest for each." />}

        {d.rows.map((r, i) => (
          <Animated.View key={r.key} entering={FadeInDown.springify()} layout={LinearTransition}>
            <RowEditor
              row={r}
              index={i}
              count={d.rows.length}
              linkedAbove={i > 0 && d.rows[i - 1].linkNext}
              weightUnit={units.weightUnit}
              onChange={(patch) => setRow(r.key, patch)}
              onMove={(dir) => move(i, dir)}
              onRemove={() => removeRow(r.key)}
            />
          </Animated.View>
        ))}

        <Button variant="secondary" title="+ Add exercise" onPress={() => setPicking(true)} />

        {!!squads?.length && (
          <View style={{ gap: space(2) }}>
            <Text variant="label" tone="muted">Visibility</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space(2) }}>
              <Chip label="Private" selected={!d.squadId} onPress={() => set({ squadId: null })} />
              {squads.map((sq) => <Chip key={sq.id} label={`Share · ${sq.name}`} selected={d.squadId === sq.id} onPress={() => set({ squadId: sq.id })} />)}
            </ScrollView>
            <Text variant="caption" tone="faint">Shared templates can be viewed and copied by that squad. Only you can edit.</Text>
          </View>
        )}

        <ErrorText error={save.error ? errorMessage(save.error) : null} />
        <Button title={id ? 'Save changes' : 'Save template'} loading={save.isPending} onPress={submit} />
      </Screen>

      <ExercisePicker
        visible={picking}
        onClose={() => setPicking(false)}
        onPick={(ex) => {
          const timed = ex.tracking === 'duration' || ex.tracking === 'distance_duration'
          setD((p) => ({
            ...p,
            rows: [
              ...p.rows,
              { key: `n${ex.id}-${p.rows.length}-${Math.floor(performance.now())}`, exercise: { id: ex.id, name: ex.name, muscle_group: ex.muscle_group, tracking: ex.tracking }, sets: '3', reps: timed ? '' : '10', weight: '', duration: timed ? '30' : '', rest: '90', linkNext: false, progKg: '', progPct: '', progAllReps: false, showProg: false },
            ],
          }))
          setPicking(false)
        }}
      />
    </View>
  )
}

function NumField({ label, value, onChange, decimal }: { label: string; value: string; onChange: (v: string) => void; decimal?: boolean }) {
  return (
    <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
      <Text variant="label" tone="faint" style={{ textAlign: 'center' }}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={(v) => onChange(v.replace(decimal ? /[^0-9.]/g : /[^0-9]/g, '').slice(0, 6))}
        keyboardType={decimal ? 'decimal-pad' : 'number-pad'}
        placeholder="–"
        placeholderTextColor={colors.faint}
        style={{ height: 40, borderRadius: radius.sm, backgroundColor: colors.surface2, color: colors.text, textAlign: 'center', fontSize: 16, fontFamily: fonts.semibold }}
      />
    </View>
  )
}

function IconBtn({ icon, onPress, disabled, label }: { icon: keyof typeof Ionicons.glyphMap; onPress: () => void; disabled?: boolean; label: string }) {
  return (
    <Pressable accessibilityLabel={label} disabled={disabled} onPress={onPress} hitSlop={6} style={({ pressed }) => ({ width: 32, height: 32, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: pressed ? colors.surface3 : colors.surface2, opacity: disabled ? 0.35 : 1 })}>
      <Ionicons name={icon} size={16} color={colors.text} />
    </Pressable>
  )
}

function RowEditor({ row, index, count, linkedAbove, weightUnit, onChange, onMove, onRemove }: { row: Row; index: number; count: number; linkedAbove: boolean; weightUnit: string; onChange: (p: Partial<Row>) => void; onMove: (dir: -1 | 1) => void; onRemove: () => void }) {
  const t = row.exercise.tracking
  const timed = t === 'duration' || t === 'distance_duration'
  const inSuperset = linkedAbove || row.linkNext
  return (
    <Card style={[{ gap: space(3), padding: space(3) }, inSuperset && { borderLeftWidth: 3, borderLeftColor: colors.accent }]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(2) }}>
        <Text variant="number" tone="faint" style={{ width: 26 }}>{index + 1}</Text>
        <Text variant="heading" style={{ flex: 1 }} numberOfLines={2}>{row.exercise.name}</Text>
        <IconBtn icon="chevron-up" label="Move up" disabled={index === 0} onPress={() => onMove(-1)} />
        <IconBtn icon="chevron-down" label="Move down" disabled={index === count - 1} onPress={() => onMove(1)} />
        <IconBtn icon="trash-outline" label="Remove" onPress={onRemove} />
      </View>
      <View style={{ flexDirection: 'row', gap: space(2) }}>
        <NumField label="Sets" value={row.sets} onChange={(sets) => onChange({ sets })} />
        {timed ? <NumField label="Sec" value={row.duration} onChange={(duration) => onChange({ duration })} /> : <NumField label="Reps" value={row.reps} onChange={(reps) => onChange({ reps })} />}
        {t === 'weight_reps' && <NumField label={weightUnit} value={row.weight} onChange={(weight) => onChange({ weight })} decimal />}
        <NumField label="Rest s" value={row.rest} onChange={(rest) => onChange({ rest })} />
      </View>
      <View style={{ flexDirection: 'row', gap: space(2), flexWrap: 'wrap' }}>
        {index < count - 1 && <Chip label={row.linkNext ? 'Superset with next ✓' : 'Superset with next'} selected={row.linkNext} onPress={() => onChange({ linkNext: !row.linkNext })} />}
        {t === 'weight_reps' && <Chip label={row.showProg ? 'Progression ✓' : 'Progression'} selected={row.showProg} onPress={() => onChange({ showProg: !row.showProg })} />}
      </View>
      {row.showProg && t === 'weight_reps' && (
        <View style={{ gap: space(2), padding: space(3), borderRadius: radius.md, backgroundColor: colors.bgElevated }}>
          <Text variant="caption" tone="muted">Each week, suggest a heavier weight when you start this template.</Text>
          <View style={{ flexDirection: 'row', gap: space(2) }}>
            <NumField label={`+${weightUnit} / week`} value={row.progKg} onChange={(progKg) => onChange({ progKg })} decimal />
            <NumField label="+% / week" value={row.progPct} onChange={(progPct) => onChange({ progPct })} decimal />
          </View>
          <Toggle label="Only if all target reps were hit" hint="Otherwise repeat last week’s weight." value={row.progAllReps} onChange={(progAllReps) => onChange({ progAllReps })} />
        </View>
      )}
    </Card>
  )
}
