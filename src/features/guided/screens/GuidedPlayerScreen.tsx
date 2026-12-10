import { useKeepAwake } from 'expo-keep-awake'
import { Ionicons } from '@expo/vector-icons'
import { router, useLocalSearchParams } from 'expo-router'
import { useEffect, useReducer } from 'react'
import { Pressable, useWindowDimensions, View } from 'react-native'
import Animated, { FadeIn, FadeInDown, ZoomIn } from 'react-native-reanimated'
import { SafeAreaView } from 'react-native-safe-area-context'
import { Button, Card, EmptyState, Text } from '@/components/ui'
import { Glow } from '@/components/motion/Glow'
import { Lottie } from '@/components/motion/Lottie'
import { ProgressRing } from '@/components/motion/SuccessRing'
import { formatDuration } from '@/features/workouts/calories'
import { haptics } from '@/lib/haptics'
import { useNow } from '@/lib/useNow'
import { colors, fonts, MAX_WIDTH, radius, space } from '@/theme'
import { ROUTINES, routineProgram, timerProgram, type Phase, type Program, type TimerMode } from '../routines'

const PHASE: Record<Phase, { color: string; label: string }> = {
  prep: { color: colors.warning, label: 'Get ready' },
  work: { color: colors.accent, label: 'Work' },
  rest: { color: colors.ice, label: 'Rest' },
}

const WORK_LABEL: Record<string, string> = { tabata: 'rounds', hiit: 'rounds', custom: 'rounds', emom: 'minutes' }

// ---------------------------------------------------------------- state machine (pure; time comes in with actions)

interface PlayerState {
  durations: number[]
  index: number
  status: 'ready' | 'running' | 'paused' | 'done'
  endsAt: number // running: when the current step ends
  remainingMs: number // ready/paused: time left in the current step
  elapsedMs: number // banked active time
  runningSince: number
  rounds: number // AMRAP
}

type Action = { type: 'start' | 'pause' | 'next' | 'prev' | 'finish'; at: number } | { type: 'round' } | { type: 'restart' }

const initial = (durations: number[]): PlayerState => ({ durations, index: 0, status: 'ready', endsAt: 0, remainingMs: durations[0] * 1000, elapsedMs: 0, runningSince: 0, rounds: 0 })

function goTo(s: PlayerState, i: number, at: number): PlayerState {
  if (i >= s.durations.length) return { ...s, status: 'done', elapsedMs: s.elapsedMs + (s.status === 'running' ? at - s.runningSince : 0) }
  const remainingMs = s.durations[i] * 1000
  return { ...s, index: i, remainingMs, endsAt: s.status === 'running' ? at + remainingMs : 0 }
}

function reducer(s: PlayerState, a: Action): PlayerState {
  switch (a.type) {
    case 'start':
      if (s.status !== 'ready' && s.status !== 'paused') return s
      return { ...s, status: 'running', runningSince: a.at, endsAt: a.at + s.remainingMs }
    case 'pause':
      if (s.status !== 'running') return s
      return { ...s, status: 'paused', remainingMs: Math.max(0, s.endsAt - a.at), elapsedMs: s.elapsedMs + (a.at - s.runningSince) }
    case 'next':
      return s.status === 'done' ? s : goTo(s, s.index + 1, a.at)
    case 'prev': {
      if (s.status === 'done') return s
      const spent = s.durations[s.index] * 1000 - (s.status === 'running' ? s.endsAt - a.at : s.remainingMs)
      return goTo(s, spent > 3000 || s.index === 0 ? s.index : s.index - 1, a.at) // like a music player: restart, or go back
    }
    case 'finish':
      return s.status === 'done' ? s : goTo(s, s.durations.length, a.at)
    case 'round':
      return { ...s, rounds: s.rounds + 1 }
    case 'restart':
      return initial(s.durations)
  }
}

// ---------------------------------------------------------------- screen

/** /workout/guided/[routine] – a built-in routine id, or "timer" with ?mode=tabata|hiit|emom|amrap|custom&work&rest&rounds&minutes. */
export function GuidedPlayerScreen() {
  useKeepAwake()
  const p = useLocalSearchParams<{ routine: string; mode?: string; work?: string; rest?: string; rounds?: string; minutes?: string }>()
  const num = (v?: string) => (v ? Number(v) : undefined)
  const routine = ROUTINES.find((r) => r.id === p.routine)
  const program: Program | null =
    p.routine === 'timer'
      ? timerProgram((p.mode as TimerMode) ?? 'tabata', { work: num(p.work), rest: num(p.rest), rounds: num(p.rounds), minutes: num(p.minutes) })
      : routine
        ? routineProgram(routine)
        : null

  if (!program) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
        <EmptyState title="Workout not found" action={<Button title="Back to guided workouts" onPress={() => router.replace('/workout/guided')} />} />
      </SafeAreaView>
    )
  }
  return <Player key={`${program.id}-${program.steps.length}-${program.title}`} program={program} />
}

function Player({ program }: { program: Program }) {
  const [s, dispatch] = useReducer(reducer, program.steps.map((x) => x.seconds), initial)
  const now = useNow()
  const { width } = useWindowDimensions()
  const step = program.steps[Math.min(s.index, program.steps.length - 1)]
  const running = s.status === 'running'
  const leftMs = running ? Math.max(0, s.endsAt - now) : s.remainingMs
  const secs = Math.ceil(leftMs / 1000)
  const elapsed = Math.floor((s.elapsedMs + (running ? Math.max(0, now - s.runningSince) : 0)) / 1000)
  const phase = PHASE[step.phase]
  const nextWork = program.steps.slice(s.index + 1).find((x) => x.phase === 'work')
  const ring = Math.min(300, width - space(20))

  // Advance exactly at the end of each step (chained from endsAt, so no drift).
  useEffect(() => {
    if (s.status !== 'running') return
    const endsAt = s.endsAt
    const t = setTimeout(() => dispatch({ type: 'next', at: endsAt }), Math.max(0, endsAt - Date.now()))
    return () => clearTimeout(t)
  }, [s.status, s.endsAt])

  // 3-2-1 tick, then a strong buzz when a new phase begins.
  useEffect(() => {
    if (running && secs >= 1 && secs <= 3) haptics.tap()
  }, [secs, running])
  useEffect(() => {
    if (running) haptics.success()
  }, [s.index, running])
  useEffect(() => {
    if (s.status === 'done') haptics.success()
  }, [s.status])

  if (s.status === 'done') return <Finished program={program} seconds={Math.floor(s.elapsedMs / 1000)} rounds={s.rounds} onAgain={() => dispatch({ type: 'restart' })} />

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Glow color={phase.color} opacity={running ? 0.28 : 0.12} />
      <SafeAreaView style={{ flex: 1 }}>
        <View style={{ flex: 1, width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center', paddingHorizontal: space(5), paddingVertical: space(3), justifyContent: 'space-between', gap: space(3) }}>
          {/* Top bar */}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(3) }}>
            <Pressable accessibilityLabel="Close" onPress={() => router.back()} hitSlop={10}>
              <Ionicons name="close" size={28} color={colors.text} />
            </Pressable>
            <View style={{ flex: 1 }}>
              <Text variant="label" tone="muted" numberOfLines={1}>{program.title}</Text>
              <Text variant="caption" tone="faint">{step.counter ?? `Step ${s.index + 1} / ${program.steps.length}`}</Text>
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <Text variant="label" tone="muted">Elapsed</Text>
              <Text variant="heading" style={{ fontVariant: ['tabular-nums'] }}>{formatDuration(elapsed)}</Text>
            </View>
          </View>

          {/* Countdown */}
          <View style={{ alignItems: 'center', gap: space(3) }}>
            <Animated.View key={`${s.index}-label`} entering={FadeIn.duration(200)}>
              <Text variant="label" style={{ color: phase.color, fontSize: 14, letterSpacing: 3 }}>{phase.label}</Text>
            </Animated.View>
            <ProgressRing value={1 - leftMs / (s.durations[s.index] * 1000)} size={ring} stroke={14} color={phase.color}>
              <Text style={{ fontFamily: fonts.display, fontSize: ring * 0.42, lineHeight: ring * 0.44, color: secs <= 3 && running ? phase.color : colors.text, fontVariant: ['tabular-nums'] }}>
                {secs >= 60 ? formatDuration(secs) : secs}
              </Text>
              {s.status !== 'running' && <Text variant="label" tone="muted">{s.status === 'ready' ? 'Tap play to start' : 'Paused'}</Text>}
            </ProgressRing>
          </View>

          {/* Current move */}
          <Animated.View key={`${s.index}-move`} entering={FadeInDown.springify()} style={{ alignItems: 'center', gap: space(2) }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(2) }}>
              <Ionicons name={step.icon} size={24} color={phase.color} />
              <Text variant="display" style={{ textAlign: 'center' }} numberOfLines={2}>{step.title}</Text>
            </View>
            {step.cue && <Text tone="muted" style={{ textAlign: 'center' }}>{step.cue}</Text>}
          </Animated.View>

          {program.countRounds && (
            <Pressable
              accessibilityLabel="Add a round"
              onPress={() => {
                haptics.tap()
                dispatch({ type: 'round' })
              }}
              style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space(3), padding: space(3), borderRadius: radius.lg, borderWidth: 1, borderColor: colors.accent, backgroundColor: pressed ? colors.accentDim : 'transparent' })}
            >
              <Text variant="number" tone="accent">{s.rounds}</Text>
              <Text variant="bodyStrong">rounds · tap +1</Text>
            </Pressable>
          )}

          {/* Next up */}
          <Card style={{ flexDirection: 'row', alignItems: 'center', gap: space(3), paddingVertical: space(3) }}>
            <Text variant="label" tone="muted">Next up</Text>
            {nextWork ? (
              <>
                <Ionicons name={nextWork.icon} size={18} color={colors.muted} />
                <Text variant="bodyStrong" style={{ flex: 1 }} numberOfLines={1}>{nextWork.title}</Text>
              </>
            ) : (
              <Text variant="bodyStrong" style={{ flex: 1 }}>Finish line</Text>
            )}
          </Card>

          {/* Controls */}
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space(8) }}>
            <RoundBtn icon="play-skip-back" label="Back" onPress={() => dispatch({ type: 'prev', at: Date.now() })} />
            <Pressable
              accessibilityLabel={running ? 'Pause' : 'Play'}
              onPress={() => {
                haptics.tap()
                dispatch({ type: running ? 'pause' : 'start', at: Date.now() })
              }}
              style={({ pressed }) => ({ width: 84, height: 84, borderRadius: 42, alignItems: 'center', justifyContent: 'center', backgroundColor: phase.color, transform: [{ scale: pressed ? 0.95 : 1 }] })}
            >
              <Ionicons name={running ? 'pause' : 'play'} size={38} color={colors.accentText} style={{ marginLeft: running ? 0 : 4 }} />
            </Pressable>
            <RoundBtn icon="play-skip-forward" label="Skip" onPress={() => dispatch({ type: 'next', at: Date.now() })} />
          </View>
          <Pressable onPress={() => dispatch({ type: 'finish', at: Date.now() })} hitSlop={8} style={{ alignSelf: 'center' }}>
            <Text variant="caption" tone="faint">End workout early</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    </View>
  )
}

function RoundBtn({ icon, label, onPress }: { icon: keyof typeof Ionicons.glyphMap; label: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityLabel={label}
      onPress={() => {
        haptics.tap()
        onPress()
      }}
      style={({ pressed }) => ({ width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center', backgroundColor: pressed ? colors.surface3 : colors.surface2, borderWidth: 1, borderColor: colors.border })}
    >
      <Ionicons name={icon} size={22} color={colors.text} />
    </Pressable>
  )
}

function Finished({ program, seconds, rounds, onAgain }: { program: Program; seconds: number; rounds: number; onAgain: () => void }) {
  const moves = program.steps.filter((x) => x.phase === 'work').length
  const minutes = Math.max(1, Math.round(seconds / 60))
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Glow opacity={0.22} />
      <SafeAreaView style={{ flex: 1 }}>
        <View style={{ flex: 1, width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center', padding: space(5), justifyContent: 'center', gap: space(5) }}>
          <View style={{ alignItems: 'center', gap: space(2) }}>
            <Lottie name="success" size={180} loop={false} />
            <Animated.View entering={ZoomIn.delay(300).springify()}>
              <Text variant="label" tone="accent" style={{ textAlign: 'center' }}>Workout complete</Text>
              <Text variant="display" style={{ textAlign: 'center' }}>{program.title}</Text>
            </Animated.View>
          </View>
          <Card style={{ flexDirection: 'row', justifyContent: 'space-around', paddingVertical: space(4) }}>
            <Stat value={formatDuration(seconds)} label="time" />
            {program.countRounds ? <Stat value={String(rounds)} label="rounds done" /> : <Stat value={String(moves)} label={WORK_LABEL[program.id] ?? 'moves'} />}
          </Card>
          <View style={{ gap: space(2) }}>
            <Button
              title="Log this workout"
              icon={<Ionicons name="camera" size={18} color={colors.accentText} />}
              onPress={() =>
                router.replace({
                  pathname: '/workout/quick',
                  params: { category: program.category, minutes: String(minutes), caption: program.countRounds ? `${program.title}: ${rounds} rounds` : `Finished ${program.title}` },
                })
              }
            />
            <Button variant="secondary" title="Do it again" onPress={onAgain} />
            <Button variant="ghost" title="Done" onPress={() => router.back()} />
          </View>
        </View>
      </SafeAreaView>
    </View>
  )
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <View style={{ alignItems: 'center' }}>
      <Text variant="number" style={{ fontVariant: ['tabular-nums'] }}>{value}</Text>
      <Text variant="caption" tone="muted">{label}</Text>
    </View>
  )
}
