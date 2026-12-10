import { Ionicons } from '@expo/vector-icons'
import { router, useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { ScrollView, View } from 'react-native'
import Animated, { FadeInDown } from 'react-native-reanimated'
import { Button, Card, Chip, EmptyState, ErrorText, Skeleton, Text } from '@/components/ui'
import { Screen } from '@/components/layout/Screen'
import { useAuth } from '@/features/auth/AuthProvider'
import { useMySquads } from '@/features/squads/hooks'
import { ExerciseInfoSheet, InfoButton } from '@/features/workouts/components/ExerciseInfoSheet'
import { useWorkoutSession } from '@/features/workouts/session/store'
import { useUnits } from '@/features/workouts/units'
import { errorMessage } from '@/lib/errors'
import { colors, radius, space } from '@/theme'
import { BackHeader } from '../components/BackHeader'
import { categoryIcon, estimateMinutes, formatRest, formatTarget, fromKg, progressionText } from '../format'
import { templateKind, useDeleteTemplate, useDuplicateTemplate, useShareTemplate, useStartTemplate, useTemplate, useTemplateSuggestions } from '../hooks'
import type { TemplateExercise, WorkoutTemplate } from '../types'

/** /workout/templates/[id] – targets, start, copy, share, edit. */
export function TemplateDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const { data, isLoading, error } = useTemplate(id)

  if (isLoading && !data) {
    return (
      <Screen>
        <Skeleton height={32} width="60%" />
        <Skeleton height={120} />
        <Skeleton height={240} />
      </Screen>
    )
  }
  if (!data) {
    return (
      <Screen>
        <BackHeader title="Template" />
        <ErrorText error={error ? errorMessage(error) : null} />
        <EmptyState title="Template not found" hint="It may have been deleted or is no longer shared with you." action={<Button title="Browse plans" onPress={() => router.replace('/workout/templates')} />} />
      </Screen>
    )
  }
  return <Detail t={data} />
}

function Detail({ t }: { t: WorkoutTemplate }) {
  const { user } = useAuth()
  const units = useUnits()
  const active = useWorkoutSession()
  const kind = templateKind(t, user?.id)
  const { start, pending } = useStartTemplate()
  const { data: suggestions } = useTemplateSuggestions(t.id)
  const duplicate = useDuplicateTemplate()
  const del = useDeleteTemplate()
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [infoId, setInfoId] = useState<string | null>(null)
  const suggested = new Map((suggestions ?? []).map((s) => [s.template_exercise_id, s]))
  const minutes = t.est_minutes ?? estimateMinutes(t.exercises)
  const totalSets = t.exercises.reduce((a, e) => a + e.target_sets, 0)
  const eyebrow = kind === 'builtin' ? 'Built-in plan' : kind === 'mine' ? (t.squad_name ? `Mine · shared with ${t.squad_name}` : 'Mine · private') : `By ${t.owner_name ?? 'a squadmate'} · ${t.squad_name ?? 'squad'}`

  async function copy() {
    const newId = await duplicate.duplicate(t)
    router.replace(`/workout/templates/${newId}`)
  }

  async function remove() {
    await del.mutateAsync(t.id)
    router.back()
  }

  return (
    <Screen>
      <BackHeader eyebrow={eyebrow} title={t.name} />

      <Card accent style={{ gap: space(4) }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(3) }}>
          <View style={{ width: 48, height: 48, borderRadius: 14, backgroundColor: colors.accentDim, alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name={categoryIcon(t.category)} size={22} color={colors.accent} />
          </View>
          <View style={{ flex: 1, flexDirection: 'row', justifyContent: 'space-around' }}>
            <Stat value={minutes ? String(minutes) : '–'} label="min" />
            <Stat value={String(t.exercises.length)} label="exercises" />
            <Stat value={String(totalSets)} label="sets" />
          </View>
        </View>
        {t.description && <Text tone="muted">{t.description}</Text>}
        <Button
          title={active ? 'Finish your current workout first' : `Start ${t.name}`}
          icon={active ? undefined : <Ionicons name="play" size={18} color={colors.accentText} />}
          disabled={!!active || t.exercises.length === 0}
          loading={pending === t.id}
          onPress={() => start(t)}
        />
      </Card>

      <Text variant="label" tone="muted">Exercises</Text>
      {t.exercises.length === 0 && <EmptyState title="No exercises yet" hint={kind === 'mine' ? 'Edit this template to add some.' : undefined} />}
      {t.exercises.map((e, i) => (
        <Animated.View key={e.id} entering={FadeInDown.delay(Math.min(i, 10) * 30).springify()}>
          <ExerciseRow
            e={e}
            index={i}
            linkedAbove={i > 0 && e.superset_group != null && t.exercises[i - 1].superset_group === e.superset_group}
            linkedBelow={e.superset_group != null && t.exercises[i + 1]?.superset_group === e.superset_group}
            weightUnit={units.weightUnit}
            toKg={units.toKg}
            suggestion={suggested.get(e.id)?.suggested_weight_kg ?? null}
            onInfo={() => setInfoId(e.exercise_id)}
          />
        </Animated.View>
      ))}

      {kind === 'mine' && <ShareRow t={t} />}

      <ErrorText error={duplicate.error ? errorMessage(duplicate.error) : del.error ? errorMessage(del.error) : null} />
      <View style={{ gap: space(2) }}>
        {kind === 'mine' && <Button variant="secondary" title="Edit template" icon={<Ionicons name="create-outline" size={18} color={colors.text} />} onPress={() => router.push({ pathname: '/workout/templates/edit', params: { id: t.id } })} />}
        <Button variant="secondary" title={kind === 'mine' ? 'Duplicate' : 'Copy to my templates'} icon={<Ionicons name="copy-outline" size={18} color={colors.text} />} loading={duplicate.isPending} onPress={copy} />
        <Button variant="ghost" title="Add to my weekly plan" onPress={() => router.push('/workout/plan')} />
        {kind === 'mine' && (
          <Button variant="danger" title={confirmDelete ? 'Tap again to delete for good' : 'Delete template'} loading={del.isPending} onPress={() => (confirmDelete ? remove() : setConfirmDelete(true))} />
        )}
      </View>

      <ExerciseInfoSheet exerciseId={infoId} onClose={() => setInfoId(null)} />
    </Screen>
  )
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <View style={{ alignItems: 'center' }}>
      <Text variant="number">{value}</Text>
      <Text variant="caption" tone="muted">{label}</Text>
    </View>
  )
}

function ExerciseRow({ e, index, linkedAbove, linkedBelow, weightUnit, toKg, suggestion, onInfo }: { e: TemplateExercise; index: number; linkedAbove: boolean; linkedBelow: boolean; weightUnit: string; toKg: number; suggestion: number | null; onInfo: () => void }) {
  const prog = progressionText(e, weightUnit, toKg)
  const showSuggestion = suggestion != null && suggestion !== e.target_weight_kg
  return (
    <View style={{ flexDirection: 'row', gap: space(2) }}>
      <View style={{ width: 4, borderRadius: 2, marginTop: linkedAbove ? -space(4) : 0, backgroundColor: linkedAbove || linkedBelow ? colors.accent : 'transparent' }} />
      <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: space(3), padding: space(3), borderRadius: radius.md, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border }}>
        <Text variant="number" tone="faint" style={{ width: 28, textAlign: 'center' }}>{index + 1}</Text>
        <View style={{ flex: 1, gap: 2 }}>
          <Text variant="bodyStrong">{e.exercise.name}</Text>
          <Text variant="caption" tone="muted">{formatTarget(e, weightUnit, toKg)} · {formatRest(e.rest_sec)}</Text>
          {(linkedAbove || linkedBelow) && <Text variant="caption" tone="accent">Superset{linkedBelow ? ' · alternate with next' : ''}</Text>}
          {prog && <Text variant="caption" tone="faint">↗ {prog}</Text>}
          {showSuggestion && <Text variant="captionStrong" tone="accent">Today: {fromKg(suggestion, toKg)} {weightUnit}</Text>}
        </View>
        <InfoButton label={e.exercise.name} onPress={onInfo} />
      </View>
    </View>
  )
}

function ShareRow({ t }: { t: WorkoutTemplate }) {
  const { data: squads } = useMySquads()
  const share = useShareTemplate(t.id)
  if (!squads?.length) return null
  return (
    <View style={{ gap: space(2) }}>
      <Text variant="label" tone="muted">Share with a squad</Text>
      <Text variant="caption" tone="faint">Squadmates can see and copy it. Only you can edit it.</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space(2) }}>
        <Chip label="Private" selected={!t.squad_id} onPress={() => share.mutate(null)} />
        {squads.map((s) => <Chip key={s.id} label={s.name} selected={t.squad_id === s.id} onPress={() => share.mutate(s.id)} />)}
      </ScrollView>
      <ErrorText error={share.error ? errorMessage(share.error) : null} />
    </View>
  )
}
