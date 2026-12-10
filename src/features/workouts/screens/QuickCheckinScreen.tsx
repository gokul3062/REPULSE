import { Ionicons } from '@expo/vector-icons'
import { router, useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { Pressable, ScrollView, View } from 'react-native'
import { Button, Chip, ErrorText, Input, Text } from '@/components/ui'
import { Screen } from '@/components/layout/Screen'
import { celebrate } from '@/lib/celebrate'
import { errorMessage } from '@/lib/errors'
import { colors, space } from '@/theme'
import { estimateCalories } from '../calories'
import { PhotoStep } from '../components/PhotoStep'
import { useCreateCheckin } from '../hooks'
import { WORKOUT_CATEGORIES, type WorkoutCategory } from '../types'
import { useUnits } from '../units'

const DURATIONS = [15, 30, 45, 60, 90]

/** Photo-only check-in for workouts that were done without live tracking. */
export function QuickCheckinScreen() {
  // Optional prefill, e.g. from a guided workout: /workout/quick?category=HIIT&minutes=8&caption=…
  const params = useLocalSearchParams<{ category?: string; minutes?: string; caption?: string }>()
  const units = useUnits()
  const create = useCreateCheckin()
  const [photo, setPhoto] = useState<string | null>(null)
  const [category, setCategory] = useState<WorkoutCategory>(() => WORKOUT_CATEGORIES.find((c) => c.value === params.category)?.value ?? 'Strength')
  const [minutes, setMinutes] = useState(() => {
    const m = Math.round(Number(params.minutes))
    return m >= 1 && m <= 600 ? m : 45
  })
  const [caption, setCaption] = useState(() => (params.caption ?? '').slice(0, 280))
  const durations = DURATIONS.includes(minutes) ? DURATIONS : [...DURATIONS, minutes].sort((a, b) => a - b)
  const [gym, setGym] = useState('')

  async function post() {
    if (!photo) return
    await create.mutateAsync({ photoUri: photo, category, durationMin: minutes, caption, gymName: gym })
    celebrate()
    router.dismissTo('/')
  }

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(3) }}>
        <Pressable onPress={() => router.back()} hitSlop={10}><Ionicons name="chevron-back" size={26} color={colors.text} /></Pressable>
        <Text variant="title">Quick check-in</Text>
      </View>
      <PhotoStep uri={photo} onChange={setPhoto} />

      <Text variant="label" tone="muted">Type</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space(2) }}>
        {WORKOUT_CATEGORIES.map((c) => <Chip key={c.value} label={c.value} selected={category === c.value} onPress={() => setCategory(c.value)} />)}
      </ScrollView>

      <Text variant="label" tone="muted">Duration · ~{estimateCalories(category, units.weightKg, minutes)} kcal</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space(2) }}>
        {durations.map((d) => <Chip key={d} label={`${d} min`} selected={minutes === d} onPress={() => setMinutes(d)} />)}
      </View>

      <Input placeholder="Caption (optional)" value={caption} onChangeText={setCaption} maxLength={280} />
      <Input placeholder="Gym / location (optional)" value={gym} onChangeText={setGym} maxLength={80} />
      <ErrorText error={create.error ? errorMessage(create.error) : null} />
      <Button title={photo ? 'Post check-in' : 'Take a photo first'} disabled={!photo} loading={create.isPending} onPress={post} />
    </Screen>
  )
}
