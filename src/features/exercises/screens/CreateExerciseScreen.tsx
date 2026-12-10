import { Ionicons } from '@expo/vector-icons'
import { Image } from 'expo-image'
import { router, useLocalSearchParams } from 'expo-router'
import { useState, type ReactNode } from 'react'
import { ActivityIndicator, Pressable, View } from 'react-native'
import { Screen } from '@/components/layout/Screen'
import { Button, Chip, ErrorText, Input, Text } from '@/components/ui'
import { MiniBody, MUSCLE_LABELS, MUSCLES, type Muscle } from '@/features/muscles'
import { CameraCapture } from '@/features/workouts/components/CameraCapture'
import type { MuscleGroup, Tracking } from '@/features/workouts/types'
import { stripExif } from '@/features/wellbeing'
import { errorMessage } from '@/lib/errors'
import { colors, radius, space } from '@/theme'
import { useCreateExercise } from '../hooks'
import { BODY_PARTS, EQUIPMENT, EQUIPMENT_LABELS, TRACKING_LABELS, type Equipment } from '../types'

const TRACKINGS: Tracking[] = ['weight_reps', 'reps', 'duration', 'distance_duration']

function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <View style={{ gap: space(3) }}>
      <View style={{ gap: 2 }}>
        <Text variant="label" tone="muted">{label}</Text>
        {hint && <Text variant="caption" tone="faint">{hint}</Text>}
      </View>
      {children}
    </View>
  )
}

function Wrap({ children }: { children: ReactNode }) {
  return <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space(2) }}>{children}</View>
}

function Photo({ uri, onChange }: { uri: string | null; onChange: (uri: string | null) => void }) {
  const [camera, setCamera] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function capture(raw: string) {
    setBusy(true)
    setError(null)
    try {
      onChange(await stripExif(raw))
      setCamera(false)
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  if (busy) {
    return (
      <View style={{ width: '100%', aspectRatio: 4 / 3, borderRadius: radius.lg, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator color={colors.accent} />
      </View>
    )
  }
  if (uri) {
    return (
      <View style={{ gap: space(2) }}>
        <Image source={{ uri }} contentFit="cover" style={{ width: '100%', aspectRatio: 4 / 3, borderRadius: radius.lg, backgroundColor: colors.accentDim }} />
        <View style={{ flexDirection: 'row', gap: space(2) }}>
          <Button style={{ flex: 1 }} size="sm" variant="secondary" title="Retake" onPress={() => { onChange(null); setCamera(true) }} />
          <Button style={{ flex: 1 }} size="sm" variant="ghost" title="Remove" onPress={() => onChange(null)} />
        </View>
      </View>
    )
  }
  if (camera) {
    return (
      <View style={{ gap: space(2) }}>
        <CameraCapture onCapture={capture} />
        <Button size="sm" variant="ghost" title="Cancel" onPress={() => setCamera(false)} />
        <ErrorText error={error} />
      </View>
    )
  }
  return (
    <Pressable
      onPress={() => setCamera(true)}
      accessibilityRole="button"
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: space(3), padding: space(4), borderRadius: radius.lg, backgroundColor: pressed ? colors.surface2 : colors.surface })}
    >
      <View style={{ width: 44, height: 44, borderRadius: radius.md, backgroundColor: colors.accentDim, alignItems: 'center', justifyContent: 'center' }}>
        <Ionicons name="camera-outline" size={22} color={colors.accent} />
      </View>
      <View style={{ flex: 1 }}>
        <Text variant="bodyStrong">Add a photo</Text>
        <Text variant="caption" tone="muted">Optional — snap the machine or the setup.</Text>
      </View>
    </Pressable>
  )
}

/** /exercises/new — create your own exercise (only you see it in the library and pickers). */
export function CreateExerciseScreen() {
  const params = useLocalSearchParams<{ name?: string }>()
  const create = useCreateExercise()
  const [name, setName] = useState(typeof params.name === 'string' ? params.name : '')
  const [group, setGroup] = useState<MuscleGroup | null>(null)
  const [equipment, setEquipment] = useState<Equipment>('bodyweight')
  const [tracking, setTracking] = useState<Tracking>('weight_reps')
  const [primary, setPrimary] = useState<Muscle[]>([])
  const [secondary, setSecondary] = useState<Muscle[]>([])
  const [photo, setPhoto] = useState<string | null>(null)

  /** Tap cycles a muscle: off → main → also works → off. */
  function cycle(m: Muscle) {
    if (primary.includes(m)) {
      setPrimary(primary.filter((x) => x !== m))
      setSecondary([...secondary, m])
    } else if (secondary.includes(m)) {
      setSecondary(secondary.filter((x) => x !== m))
    } else {
      setPrimary([...primary, m])
    }
  }

  function pickGroup(g: MuscleGroup) {
    setGroup(g)
    if (g === 'cardio' && tracking === 'weight_reps') setTracking('duration')
  }

  const valid = name.trim().length >= 2 && name.trim().length <= 80 && !!group

  async function save() {
    if (!valid || !group) return
    const ex = await create.mutateAsync({ name, muscleGroup: group, equipment, tracking, primary, secondary, photoUri: photo })
    router.replace(`/exercises/${ex.id}`)
  }

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(3) }}>
        <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace('/exercises'))} hitSlop={12} accessibilityRole="button" accessibilityLabel="Back">
          <Ionicons name="chevron-back" size={26} color={colors.text} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text variant="title">New exercise</Text>
          <Text variant="caption" tone="muted">Only you see it — in the library and when logging.</Text>
        </View>
      </View>

      <Input label="Name" placeholder="e.g. Landmine press" value={name} onChangeText={setName} maxLength={80} autoCapitalize="words" />

      <Field label="Body part">
        <Wrap>
          {BODY_PARTS.map((b) => <Chip key={b.value} label={b.label} selected={group === b.value} onPress={() => pickGroup(b.value)} />)}
        </Wrap>
      </Field>

      <Field label="Muscles" hint="Optional. Tap once for main, twice for “also works”. We fill sensible defaults from the body part.">
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(4) }}>
          <MiniBody muscles={primary} secondary={secondary} size={72} />
          <Text variant="caption" tone="muted" style={{ flex: 1 }}>
            {primary.length ? primary.map((m) => MUSCLE_LABELS[m]).join(', ') : 'No main muscle picked'}
            {secondary.length ? ` · also ${secondary.map((m) => MUSCLE_LABELS[m]).join(', ')}` : ''}
          </Text>
        </View>
        <Wrap>
          {MUSCLES.map((m) => (
            <Chip key={m} label={secondary.includes(m) ? `${MUSCLE_LABELS[m]} · also` : MUSCLE_LABELS[m]} selected={primary.includes(m) || secondary.includes(m)} onPress={() => cycle(m)} />
          ))}
        </Wrap>
      </Field>

      <Field label="Equipment">
        <Wrap>
          {EQUIPMENT.map((e) => <Chip key={e} label={EQUIPMENT_LABELS[e]} selected={equipment === e} onPress={() => setEquipment(e)} />)}
        </Wrap>
      </Field>

      <Field label="Track">
        <Wrap>
          {TRACKINGS.map((t) => <Chip key={t} label={TRACKING_LABELS[t]} selected={tracking === t} onPress={() => setTracking(t)} />)}
        </Wrap>
      </Field>

      <Field label="Photo">
        <Photo uri={photo} onChange={setPhoto} />
      </Field>

      <ErrorText error={create.error ? errorMessage(create.error) : null} />
      <Button title="Save exercise" disabled={!valid} loading={create.isPending} onPress={save} />
    </Screen>
  )
}
