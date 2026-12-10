import { Ionicons } from '@expo/vector-icons'
import { router, useLocalSearchParams } from 'expo-router'
import { useMemo, type ReactNode } from 'react'
import { Linking, Pressable, ScrollView, View } from 'react-native'
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context'
import { Button, EmptyState, Skeleton, Text } from '@/components/ui'
import { MiniBody, MUSCLE_LABELS } from '@/features/muscles'
import { useExerciseHistories } from '@/features/workouts/hooks'
import { fmtNum, fromKg, lastLine } from '@/features/workouts/session/math'
import { useUnits } from '@/features/workouts/units'
import { colors, hueAlpha, hues, MAX_WIDTH, radius, space } from '@/theme'
import { ExerciseFrames } from '../components/ExerciseFrames'
import { exerciseCaption } from '../components/ExerciseGridCard'
import { ExerciseThumb } from '../components/ExerciseThumb'
import { relatedExercises } from '../filter'
import { useExerciseDetail, useExerciseLibrary } from '../hooks'
import { frameUrls } from '../images'
import { CATEGORY_LABELS, equipmentLabel, groupLabel, LEVEL_LABELS, TRACKING_LABELS, type ExerciseDetail, type LibraryExercise } from '../types'
import { useAddToWorkout } from '../useAddToWorkout'

const PAD = space(5)
const SOURCE_URL = 'https://github.com/yuhonas/free-exercise-db'

function Pill({ label }: { label: string }) {
  return (
    <View style={{ paddingHorizontal: space(3), paddingVertical: space(1.5), borderRadius: radius.pill, backgroundColor: colors.surface }}>
      <Text variant="caption" tone="muted">{label}</Text>
    </View>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={{ gap: space(3) }}>
      <Text variant="label" tone="muted">{title}</Text>
      {children}
    </View>
  )
}

function Muscles({ ex }: { ex: ExerciseDetail }) {
  const { primary_muscles: p, secondary_muscles: s } = ex
  if (!p.length && !s.length) return null
  return (
    <Section title="Muscles">
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(5), padding: space(4), borderRadius: radius.lg, backgroundColor: colors.surface }}>
        <MiniBody muscles={p} secondary={s} size={110} />
        <View style={{ flex: 1, minWidth: 0, gap: space(3) }}>
          {p.length > 0 && (
            <View style={{ gap: 2 }}>
              <Text variant="caption" tone="accent">Primary</Text>
              <Text variant="bodyStrong">{p.map((m) => MUSCLE_LABELS[m]).join(', ')}</Text>
            </View>
          )}
          {s.length > 0 && (
            <View style={{ gap: 2 }}>
              <Text variant="caption" tone="muted">Secondary</Text>
              <Text>{s.map((m) => MUSCLE_LABELS[m]).join(', ')}</Text>
            </View>
          )}
        </View>
      </View>
    </Section>
  )
}

function Steps({ ex, loading }: { ex: ExerciseDetail; loading: boolean }) {
  if (loading) {
    return (
      <Section title="How to">
        {[0, 1, 2].map((i) => <Skeleton key={i} height={44} r={radius.md} />)}
      </Section>
    )
  }
  const steps = ex.steps.length ? ex.steps : ex.instructions ? [ex.instructions] : []
  if (!steps.length) return null
  return (
    <Section title="How to">
      <View style={{ gap: space(4) }}>
        {steps.map((s, i) => (
          <View key={i} style={{ flexDirection: 'row', gap: space(3) }}>
            <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: colors.accentDim, alignItems: 'center', justifyContent: 'center' }}>
              <Text variant="captionStrong" tone="accent">{i + 1}</Text>
            </View>
            <Text style={{ flex: 1, minWidth: 0 }}>{s}</Text>
          </View>
        ))}
      </View>
    </Section>
  )
}

function History({ id }: { id: string }) {
  const units = useUnits()
  const { data, pending } = useExerciseHistories([id])
  const h = data.get(id)
  if (pending.has(id)) return <Section title="Your history"><Skeleton height={72} r={radius.lg} /></Section>
  if (!h?.last_date) {
    return (
      <Section title="Your history">
        <View style={{ padding: space(4), borderRadius: radius.lg, backgroundColor: colors.surface }}>
          <Text tone="muted">You haven’t logged this one yet. Your last sets and bests will show up here.</Text>
        </View>
      </Section>
    )
  }
  const w = (kg: number | null) => (kg == null ? '–' : `${fmtNum(fromKg(kg, units.toKg))} ${units.weightUnit}`)
  const last = lastLine(h, units.toKg, units.metric ? 1 : 1.60934)
  const date = new Date(`${h.last_date}T12:00:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })
  return (
    <Section title="Your history">
      <View style={{ gap: space(3), padding: space(4), borderRadius: radius.lg, backgroundColor: colors.surface }}>
        <View style={{ flexDirection: 'row', gap: space(3) }}>
          <View style={{ flex: 1, gap: 2 }}>
            <Text variant="caption" tone="muted">Best e1RM</Text>
            <Text variant="number">{w(h.best_e1rm_kg)}</Text>
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <Text variant="caption" tone="muted">Heaviest</Text>
            <Text variant="number">{w(h.best_weight_kg)}</Text>
          </View>
        </View>
        {last && (
          <Text variant="caption" tone="muted">
            {date} · {last.replace(/^Last: /, '')}
          </Text>
        )}
      </View>
    </Section>
  )
}

function Related({ ex, list }: { ex: LibraryExercise; list: readonly LibraryExercise[] }) {
  const items = useMemo(() => relatedExercises(ex, list), [ex, list])
  if (!items.length) return null
  return (
    <Section title="Related">
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -PAD }} contentContainerStyle={{ gap: space(3), paddingHorizontal: PAD }}>
        {items.map((e) => (
          <Pressable
            key={e.id}
            onPress={() => router.push(`/exercises/${e.id}`)}
            accessibilityRole="button"
            accessibilityLabel={e.name}
            style={({ pressed }) => ({ width: 148, gap: space(2), padding: space(2), borderRadius: radius.lg, backgroundColor: pressed ? colors.surface2 : colors.surface })}
          >
            <ExerciseThumb ex={e} />
            <View style={{ paddingHorizontal: space(1), paddingBottom: space(1) }}>
              <Text variant="captionStrong" numberOfLines={2} style={{ minHeight: 36 }}>{e.name}</Text>
              <Text variant="caption" tone="muted" numberOfLines={1}>{exerciseCaption(e)}</Text>
            </View>
          </Pressable>
        ))}
      </ScrollView>
    </Section>
  )
}

/** /exercises/[id] — moving picture, muscles, steps, my history and bests, related moves, and "use it". */
export function ExerciseDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const insets = useSafeAreaInsets()
  const { data: ex, isLoading, isPlaceholderData, error } = useExerciseDetail(id)
  const { data: library } = useExerciseLibrary()
  const use = useAddToWorkout()

  const back = (
    <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace('/exercises'))} hitSlop={12} accessibilityRole="button" accessibilityLabel="Back">
      <Ionicons name="chevron-back" size={26} color={colors.text} />
    </Pressable>
  )

  if (!ex) {
    return (
      <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.bg }}>
        <View style={{ width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center', padding: PAD, gap: space(5) }}>
          {back}
          {isLoading ? (
            <>
              <Skeleton height={240} r={radius.xl} />
              <Skeleton width="70%" height={24} />
              <Skeleton height={120} r={radius.lg} />
            </>
          ) : (
            <EmptyState title="Exercise not found" hint={error ? 'Could not load this exercise.' : 'It may be private or no longer exist.'} />
          )}
        </View>
      </SafeAreaView>
    )
  }

  const meta = [groupLabel(ex.muscle_group), equipmentLabel(ex.equipment), ex.level && LEVEL_LABELS[ex.level], ex.category && CATEGORY_LABELS[ex.category], TRACKING_LABELS[ex.tracking]].filter(Boolean) as string[]

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView contentContainerStyle={{ paddingHorizontal: PAD, paddingTop: space(3), paddingBottom: space(32) }}>
        <View style={{ width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center', gap: space(6) }}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>{back}</View>
          <ExerciseFrames frames={frameUrls(ex)} cardio={ex.muscle_group === 'cardio'} />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Start guided set"
            onPress={() => router.push({ pathname: '/exercises/guide/[id]', params: { id: ex.id } })}
            style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: space(3), padding: space(3.5), borderRadius: radius.lg, backgroundColor: pressed ? colors.surface2 : colors.surface, borderWidth: 1, borderColor: hueAlpha(hues.training, 0.3) })}
          >
            <View style={{ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: hues.training }}>
              <Ionicons name="play" size={20} color={colors.accentText} style={{ marginLeft: 2 }} />
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text variant="bodyStrong">Guided set</Text>
              <Text variant="caption" tone="muted" numberOfLines={1}>Follow the movement · tempo · voice count</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.faint} />
          </Pressable>
          <View style={{ gap: space(3) }}>
            {ex.created_by && <Text variant="label" tone="muted">Your exercise</Text>}
            <Text variant="title">{ex.name}</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space(2) }}>
              {meta.map((m) => <Pill key={m} label={m} />)}
            </View>
          </View>
          <Muscles ex={ex} />
          <History id={ex.id} />
          <Steps ex={ex} loading={isPlaceholderData} />
          {library && <Related ex={ex} list={library} />}
          {ex.source === 'free-exercise-db' && (
            <Pressable onPress={() => Linking.openURL(SOURCE_URL)} accessibilityRole="link" hitSlop={6}>
              <Text variant="caption" tone="faint">Images & steps: free-exercise-db (public domain, Unlicense)</Text>
            </Pressable>
          )}
        </View>
      </ScrollView>

      <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: PAD, paddingTop: space(3), paddingBottom: insets.bottom + space(4), backgroundColor: colors.bg }}>
        <View style={{ width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center' }}>
          <Button
            title={use.already(ex.id) ? 'Add to workout again' : use.label}
            icon={<Ionicons name={use.inSession ? 'add' : 'play'} size={18} color={colors.accentText} />}
            onPress={() => use.run(ex)}
          />
        </View>
      </View>
    </SafeAreaView>
  )
}
