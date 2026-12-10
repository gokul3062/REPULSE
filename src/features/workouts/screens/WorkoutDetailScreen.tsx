import { Ionicons } from '@expo/vector-icons'
import { Image } from 'expo-image'
import { router, useLocalSearchParams } from 'expo-router'
import { type ComponentRef, useRef, useState } from 'react'
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native'
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated'
import { SafeAreaView } from 'react-native-safe-area-context'
import { Avatar, Button, Card, EmptyState, ErrorText, Skeleton, Text } from '@/components/ui'
import { useAuth } from '@/features/auth/AuthProvider'
import { ActionSheet, type SheetAction } from '@/features/social/components/ActionSheet'
import { CommentThread } from '@/features/social/components/CommentThread'
import { ReactionBar } from '@/features/social/components/ReactionBar'
import { ReactorList } from '@/features/social/components/ReactorList'
import { ReportSheet } from '@/features/social/components/ReportSheet'
import { confirmDestructive } from '@/features/social/confirm'
import { useReactions } from '@/features/social/hooks'
import type { Reaction } from '@/features/social/types'
import { timeAgo } from '@/lib/dates'
import { errorMessage } from '@/lib/errors'
import { colors, MAX_WIDTH, radius, space } from '@/theme'
import { EditWorkoutSheet } from '../components/EditWorkoutSheet'
import { WorkoutSummary } from '../components/WorkoutSummary'
import { useDeleteWorkout, useExercises, useWorkout } from '../hooks'
import { fmtNum, fromKg } from '../session/math'
import { session, useWorkoutSession } from '../session/store'
import { FEELS, WORKOUT_CATEGORIES, type Exercise, type ReactionCount, type WorkoutCategory, type WorkoutDetail, type WorkoutSet } from '../types'
import { useUnits } from '../units'

function goBack() {
  if (router.canGoBack()) router.back()
  else router.replace('/')
}

function countReactions(list: Reaction[], me?: string): { counts: ReactionCount[]; mine: string[] } {
  const byEmoji = new Map<string, number>()
  for (const r of list) byEmoji.set(r.emoji, (byEmoji.get(r.emoji) ?? 0) + 1)
  return {
    counts: [...byEmoji.entries()].map(([emoji, count]) => ({ emoji, count })).sort((a, b) => b.count - a.count),
    mine: list.filter((r) => r.user_id === me).map((r) => r.emoji),
  }
}

const EDIT_WINDOW_MS = 7 * 86_400_000

/** "Repeat this workout": a new live session with the same exercises and this workout's numbers as placeholders. */
function repeatWorkout(w: WorkoutDetail, library: Map<string, Exercise>, toKg: number) {
  const category = (WORKOUT_CATEGORIES.find((c) => c.value === w.category)?.value ?? 'Strength') as WorkoutCategory
  session.startRepeat({
    category,
    exercises: w.exercises.map((e) => {
      const ex = library.get(e.exercise_id)
      return {
        exercise: { id: e.exercise_id, name: ex?.name ?? e.name, muscle_group: ex?.muscle_group ?? 'full_body', tracking: ex?.tracking ?? 'weight_reps', equipment: ex?.equipment },
        sets: e.sets.map((x) => ({
          weight: x.weight_kg ? fmtNum(fromKg(x.weight_kg, toKg)) : undefined,
          reps: x.reps != null ? String(x.reps) : undefined,
          duration: x.duration_sec != null ? String(x.duration_sec) : undefined,
          rir: x.rir != null ? fmtNum(x.rir) : undefined,
          warmup: x.is_warmup,
        })),
      }
    }),
  })
  router.push('/workout/session')
}

function fmtDuration(sec: number) {
  const m = Math.floor(sec / 60)
  const s = sec % 60
  return m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m}:${String(s).padStart(2, '0')}`
}

/** Workout detail: photo, author, stats, exercise log, reactions, live comments, delete / report menu. */
export function WorkoutDetailScreen() {
  const { id = '', focus } = useLocalSearchParams<{ id: string; focus?: string }>()
  const { user } = useAuth()
  const { data: workout, isLoading, error, dataUpdatedAt } = useWorkout(id)
  const { data: exercises } = useExercises()
  const active = useWorkoutSession()
  const [editing, setEditing] = useState(false)
  const { data: reactions = [] } = useReactions(id)
  const del = useDeleteWorkout()
  const units = useUnits()
  const [menuOpen, setMenuOpen] = useState(false)
  const [reporting, setReporting] = useState(false)
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null)
  const scrolledToComments = useRef(false)

  const mine = !!workout && workout.user_id === user?.id
  // dataUpdatedAt is when we fetched it: a pure stand-in for "now" (the server re-checks the 7 days anyway).
  const editable = mine && dataUpdatedAt - Date.parse(workout.created_at) < EDIT_WINDOW_MS
  const feel = FEELS.find((f) => f.value === workout?.feel)
  const { counts, mine: myReactions } = countReactions(reactions, user?.id)

  const w = (kg: number) => `${Math.round((kg / units.toKg) * 10) / 10} ${units.weightUnit}`
  const d = (km: number) => `${Math.round((km / units.toKm) * 100) / 100} ${units.distanceUnit}`
  const setLine = (s: WorkoutSet) =>
    [
      s.reps != null && s.weight_kg ? `${s.reps} × ${w(s.weight_kg)}` : s.reps != null ? `${s.reps} reps` : s.weight_kg ? w(s.weight_kg) : null,
      s.duration_sec ? fmtDuration(s.duration_sec) : null,
      s.distance_km ? d(s.distance_km) : null,
      s.rir != null ? `RIR ${fmtNum(s.rir)}` : null,
    ]
      .filter(Boolean)
      .join(' · ') || '—'

  const actions: SheetAction[] = mine
    ? [
        ...(editable ? [{ label: 'Edit workout', icon: 'create-outline' as const, onPress: () => setEditing(true) }] : []),
        {
          label: 'Delete workout',
          icon: 'trash-outline',
          destructive: true,
          onPress: () =>
            confirmDestructive('Delete this workout? It will disappear from your squad feed and streak.', 'Delete', () => del.mutate(id, { onSuccess: goBack })),
        },
      ]
    : [{ label: 'Report workout', icon: 'flag-outline', onPress: () => setReporting(true) }]

  const stats = workout
    ? [
        workout.duration_min ? { icon: 'time-outline' as const, value: `${workout.duration_min} min`, label: 'Duration' } : null,
        workout.calories_kcal ? { icon: 'flame-outline' as const, value: `${workout.calories_kcal}`, label: 'kcal (est.)' } : null,
        workout.total_sets > 0 ? { icon: 'layers-outline' as const, value: `${workout.total_sets}`, label: 'Sets' } : null,
        workout.total_volume_kg > 0 ? { icon: 'barbell-outline' as const, value: w(workout.total_volume_kg), label: 'Volume' } : null,
        workout.distance_km ? { icon: 'navigate-outline' as const, value: d(workout.distance_km), label: 'Distance' } : null,
      ].filter((s) => s !== null)
    : []

  return (
    <SafeAreaView edges={['top']} style={styles.safe}>
      <View style={styles.header}>
        <Pressable accessibilityRole="button" accessibilityLabel="Back" hitSlop={10} onPress={goBack} style={styles.iconBtn}>
          <Ionicons name="chevron-back" size={22} color={colors.text} />
        </Pressable>
        <Text variant="label" tone="accent">Workout</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="Workout options" hitSlop={10} disabled={!workout} onPress={() => setMenuOpen(true)} style={styles.iconBtn}>
          <Ionicons name="ellipsis-horizontal" size={20} color={workout ? colors.text : colors.faint} />
        </Pressable>
      </View>

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView ref={scroll} contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <View style={styles.column}>
            {isLoading && (
              <View style={{ gap: space(4) }}>
                <Skeleton height={420} r={radius.lg} />
                <Skeleton width="50%" height={18} />
                <Skeleton height={90} r={radius.lg} />
              </View>
            )}
            <ErrorText error={error ? errorMessage(error) : null} />
            {!isLoading && !error && !workout && (
              <EmptyState title="Workout not found" hint="It may have been deleted, or it’s from someone outside your squads." action={<Button title="Go back" variant="secondary" onPress={goBack} />} />
            )}

            {workout && (
              <>
                {workout.photo_url && (
                  <Animated.View entering={FadeIn.duration(250)} style={styles.photoWrap}>
                    <Image source={{ uri: workout.photo_url }} style={{ width: '100%', aspectRatio: 4 / 5 }} contentFit="cover" transition={200} />
                  </Animated.View>
                )}

                <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(3) }}>
                  <Avatar name={workout.display_name} url={workout.avatar_url} size={44} />
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text variant="heading" numberOfLines={1}>{workout.display_name}</Text>
                    <Text variant="caption" tone="muted" numberOfLines={1}>
                      {timeAgo(workout.created_at)} · {new Date(workout.created_at).toLocaleString(undefined, { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}
                      {workout.gym_name ? ` · ${workout.gym_name}` : ''}
                    </Text>
                  </View>
                  {workout.is_sample && (
                    <View style={styles.sample}>
                      <Text variant="caption" tone="faint">Sample</Text>
                    </View>
                  )}
                  {workout.category && (
                    <View style={styles.category}>
                      <Text variant="captionStrong" tone="accent">{workout.category}</Text>
                    </View>
                  )}
                </View>

                {workout.caption ? <Text>{workout.caption}</Text> : null}

                {feel && (
                  <View style={styles.feel}>
                    <Text style={{ fontSize: 16 }}>{feel.emoji}</Text>
                    <Text variant="captionStrong" tone="muted">Felt {feel.label.toLowerCase()}</Text>
                  </View>
                )}

                {stats.length > 0 && <WorkoutSummary stats={stats} />}

                {workout.exercises.length > 0 && (
                  <View style={{ gap: space(3) }}>
                    <Text variant="heading">Exercises</Text>
                    {workout.exercises.map((ex, i) => (
                      <Animated.View key={ex.id} entering={FadeInDown.delay(Math.min(i, 6) * 50)}>
                        <Card style={{ gap: space(2) }}>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(2) }}>
                            <View style={styles.exNum}>
                              <Text variant="captionStrong" tone="accent">{ex.position}</Text>
                            </View>
                            <Text variant="bodyStrong" style={{ flex: 1 }} numberOfLines={2}>{ex.name}</Text>
                            <Text variant="caption" tone="muted">{ex.sets.length} {ex.sets.length === 1 ? 'set' : 'sets'}</Text>
                          </View>
                          {ex.sets.map((s) => (
                            <View key={s.set_number} style={styles.setRow}>
                              {s.is_warmup ? (
                                <View style={[styles.warm, { width: 44 }]}>
                                  <Text variant="captionStrong" style={{ color: colors.warning }}>W</Text>
                                </View>
                              ) : (
                                <Text variant="caption" tone="faint" style={{ width: 44 }}>Set {s.set_number}</Text>
                              )}
                              <Text variant="captionStrong" style={{ fontVariant: ['tabular-nums'] }}>{setLine(s)}</Text>
                            </View>
                          ))}
                          {ex.notes ? <Text variant="caption" tone="muted">{ex.notes}</Text> : null}
                        </Card>
                      </Animated.View>
                    ))}
                  </View>
                )}

                {mine && workout.exercises.length > 0 && (
                  <View style={{ gap: space(2) }}>
                    <Button
                      variant="secondary"
                      title="Repeat this workout"
                      disabled={!!active}
                      icon={<Ionicons name="repeat" size={18} color={colors.text} />}
                      onPress={() => repeatWorkout(workout, new Map((exercises ?? []).map((e) => [e.id, e])), units.toKg)}
                    />
                    {active && <Text variant="caption" tone="muted" style={{ textAlign: 'center' }}>Finish or discard your current workout first.</Text>}
                  </View>
                )}

                <Card style={{ gap: space(3) }}>
                  <ReactionBar checkinId={workout.id} reactions={counts} mine={myReactions} />
                  <ReactorList reactions={reactions} />
                </Card>

                <View
                  onLayout={(e) => {
                    if (focus !== 'comments' || scrolledToComments.current) return
                    scrolledToComments.current = true
                    scroll.current?.scrollTo({ y: Math.max(0, e.nativeEvent.layout.y - space(4)), animated: true })
                  }}
                >
                  <CommentThread checkinId={workout.id} ownerId={workout.user_id} />
                </View>
              </>
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      {workout && mine && <EditWorkoutSheet workout={workout} visible={editing} onClose={() => setEditing(false)} toKg={units.toKg} weightUnit={units.weightUnit} />}
      <ActionSheet visible={menuOpen} onClose={() => setMenuOpen(false)} actions={actions} />
      {workout && <ReportSheet visible={reporting} onClose={() => setReporting(false)} targetType="workout" targetId={workout.id} />}
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  header: {
    width: '100%',
    maxWidth: MAX_WIDTH,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: space(2),
    paddingVertical: space(1),
  },
  iconBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 22 },
  scroll: { paddingHorizontal: space(4), paddingTop: space(1), paddingBottom: space(16) },
  column: { width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center', gap: space(4) },
  photoWrap: { borderRadius: radius.lg, overflow: 'hidden', borderWidth: 1, borderColor: colors.border },
  sample: { borderRadius: radius.pill, paddingHorizontal: space(2), paddingVertical: 2, borderWidth: 1, borderColor: colors.faint },
  category: { backgroundColor: colors.accentDim, borderRadius: radius.pill, paddingHorizontal: space(2.5), paddingVertical: space(1) },
  exNum: { width: 24, height: 24, borderRadius: 12, backgroundColor: colors.accentDim, alignItems: 'center', justifyContent: 'center' },
  feel: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: space(2), borderRadius: radius.pill, paddingHorizontal: space(3), paddingVertical: space(1.5), backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  warm: { alignItems: 'flex-start' },
  setRow: { flexDirection: 'row', alignItems: 'center', gap: space(3), paddingVertical: 2 },
})
