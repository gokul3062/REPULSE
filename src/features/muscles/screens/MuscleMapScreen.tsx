import { Ionicons } from '@expo/vector-icons'
import { router } from 'expo-router'
import { useMemo, useState } from 'react'
import { Pressable, useWindowDimensions, View } from 'react-native'
import { Screen } from '@/components/layout/Screen'
import { Button, Card, Chip, EmptyState, ErrorText, Segmented, Skeleton, Text } from '@/components/ui'
import { LinearGradient } from 'expo-linear-gradient'
import { colors, hueAlpha, hues, MAX_WIDTH, radius, space } from '@/theme'
import { BODY_MAP_RATIO, BodyMap } from '../components/BodyMap'
import { MuscleLegend } from '../components/MuscleLegend'
import { MuscleSheet } from '../components/MuscleSheet'
import { daysAgoLabel, formatSets, MUSCLE_LABELS, rampColor, valuesForMode } from '../data'
import { useMuscleStats } from '../hooks'
import type { Muscle, MuscleMode, MuscleStat } from '../types'

const MODES: { value: MuscleMode; label: string }[] = [
  { value: 'balance', label: 'Balance' },
  { value: 'recovery', label: 'Recovery' },
  { value: 'last', label: 'Last trained' },
]
const WINDOWS = [7, 28, 90] as const

const SUBTITLE: Record<MuscleMode, string> = {
  balance: 'Where your training volume went.',
  recovery: 'What’s still recovering, weighted by effort.',
  last: 'Days since each muscle got work.',
}

function sortFor(mode: MuscleMode, rows: readonly MuscleStat[]) {
  const list = [...rows]
  if (mode === 'balance') return list.sort((a, b) => b.sets - a.sets || a.muscle.localeCompare(b.muscle))
  if (mode === 'recovery') return list.sort((a, b) => a.recovery - b.recovery || b.sets - a.sets)
  return list.sort((a, b) => (a.daysSince ?? 1e9) - (b.daysSince ?? 1e9) || b.sets - a.sets)
}

function MuscleRow({ stat, rank, total, mode, value, onPress }: { stat: MuscleStat; rank: number; total: number; mode: MuscleMode; value: number; onPress: () => void }) {
  const pct = total > 0 ? Math.round((stat.sets / total) * 100) : 0
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: space(3), paddingVertical: space(2.5), paddingHorizontal: space(1), borderRadius: radius.sm, backgroundColor: pressed ? colors.surface2 : 'transparent' })}
    >
      <Text variant="captionStrong" tone="faint" style={{ width: 18, textAlign: 'right' }}>{rank}</Text>
      <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: rampColor(mode, value) }} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text variant="bodyStrong" numberOfLines={1}>{MUSCLE_LABELS[stat.muscle]}</Text>
        <Text variant="caption" tone="muted" numberOfLines={1}>
          {formatSets(stat.sets)} sets · {pct}%
        </Text>
      </View>
      <View style={{ alignItems: 'flex-end', minWidth: 64 }}>
        <Text variant="captionStrong" style={{ color: rampColor('recovery', stat.recovery / 100) }}>{stat.recovery}%</Text>
        <Text variant="caption" tone="faint">{daysAgoLabel(stat.daysSince)}</Text>
      </View>
    </Pressable>
  )
}

function LoadingState({ size }: { size: number }) {
  return (
    <View style={{ gap: space(4) }}>
      <Card style={{ alignItems: 'center', gap: space(4) }}>
        <View style={{ flexDirection: 'row', gap: space(4) }}>
          <Skeleton width={(size * BODY_MAP_RATIO) / 2 - space(2)} height={size} r={radius.lg} />
          <Skeleton width={(size * BODY_MAP_RATIO) / 2 - space(2)} height={size} r={radius.lg} />
        </View>
        <Skeleton height={8} r={4} />
      </Card>
      {[0, 1, 2, 3, 4].map((i) => (
        <Skeleton key={i} height={44} r={radius.md} />
      ))}
    </View>
  )
}

/** /muscles — body map with Balance / Recovery / Last-trained views, ranked list and neglected muscles. */
export function MuscleMapScreen() {
  const [mode, setMode] = useState<MuscleMode>('balance')
  const [days, setDays] = useState<number>(28)
  const [selected, setSelected] = useState<Muscle | null>(null)
  const { data, isLoading, error, refetch } = useMuscleStats(days)
  const { width } = useWindowDimensions()

  // Card content width → map height (keeps the figure crisp from 320px phones up to desktop).
  const inner = Math.min(width, MAX_WIDTH) - space(4) * 2 - space(4) * 2
  const mapSize = Math.round(Math.min(360, inner / BODY_MAP_RATIO))

  const stats = useMemo(() => data ?? [], [data])
  const values = useMemo(() => valuesForMode(stats, mode), [stats, mode])
  const ranked = useMemo(() => sortFor(mode, stats), [stats, mode])
  const totalSets = stats.reduce((a, s) => a + s.sets, 0)
  const neglected = stats.filter((s) => s.sets === 0)
  const neverTrained = stats.length > 0 && stats.every((s) => s.lastTrained === null)
  const selectedStat = stats.find((s) => s.muscle === selected)
  const top = useMemo(() => sortFor('balance', stats)[0], [stats])

  return (
    <Screen>
      {/* Hero header: title + one-line summary, three highlight chips, and the browse shortcut. */}
      <View style={{ borderRadius: radius.xl, overflow: 'hidden', backgroundColor: colors.surface }}>
        <LinearGradient colors={[hueAlpha(hues.training, 0.22), hueAlpha(hues.steps, 0.06)]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ padding: space(5), gap: space(4) }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(3) }}>
            <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} hitSlop={10} accessibilityLabel="Back" style={{ width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.08)' }}>
              <Ionicons name="chevron-back" size={20} color={colors.text} />
            </Pressable>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text variant="label" style={{ color: hues.training }}>Muscle map</Text>
              <Text variant="display" style={{ fontSize: 32, lineHeight: 34 }}>Your body, this month</Text>
            </View>
          </View>
          <Text tone="muted">{SUBTITLE[mode]}{totalSets > 0 ? ` ${formatSets(totalSets)} weighted sets in ${days} days.` : ''}</Text>
          {data && !neverTrained && (
            <View style={{ flexDirection: 'row', gap: space(2) }}>
              {[
                { label: 'Most trained', value: top ? MUSCLE_LABELS[top.muscle] : '–', hue: hues.training, m: top?.muscle },
                { label: 'Needs work', value: neglected[0] ? MUSCLE_LABELS[neglected[0].muscle] : 'None 🎉', hue: hues.missions, m: neglected[0]?.muscle },
                { label: 'Fresh now', value: `${stats.filter((x) => x.recovery >= 90).length} muscles`, hue: hues.steps, m: undefined },
              ].map((c) => (
                <Pressable
                  key={c.label}
                  accessibilityRole="button"
                  disabled={!c.m}
                  onPress={() => c.m && setSelected(c.m)}
                  style={({ pressed }) => ({ flex: 1, minWidth: 0, gap: 2, padding: space(3), borderRadius: radius.lg, backgroundColor: pressed ? 'rgba(255,255,255,0.1)' : 'rgba(255,255,255,0.06)' })}
                >
                  <Text variant="label" style={{ color: c.hue, fontSize: 9, letterSpacing: 0.8 }} numberOfLines={1}>{c.label}</Text>
                  <Text variant="captionStrong" numberOfLines={1}>{c.value}</Text>
                </Pressable>
              ))}
            </View>
          )}
          <Pressable
            accessibilityRole="link"
            onPress={() => router.push({ pathname: '/exercises', params: { view: 'body' } })}
            style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space(2), height: 42, borderRadius: radius.pill, backgroundColor: colors.accent, opacity: pressed ? 0.85 : 1 })}
          >
            <Ionicons name="body" size={16} color={colors.accentText} />
            <Text variant="bodyStrong" tone="onAccent">Browse exercises by muscle</Text>
          </Pressable>
        </LinearGradient>
      </View>

      <Segmented options={MODES} value={mode} onChange={setMode} />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(2), flexWrap: 'wrap' }}>
        {WINDOWS.map((d) => (
          <Chip key={d} label={`${d}d`} selected={days === d} onPress={() => setDays(d)} />
        ))}
      </View>

      {isLoading && <LoadingState size={mapSize} />}
      {error && (
        <Card style={{ gap: space(3) }}>
          <ErrorText error="Couldn’t load your muscle stats." />
          <Button variant="secondary" size="sm" title="Try again" onPress={() => refetch()} />
        </Card>
      )}

      {data && neverTrained && (
        <Card style={{ alignItems: 'center' }}>
          <BodyMap values={{}} mode="balance" size={Math.min(mapSize, 240)} showLabels={false} />
          <EmptyState
            title="Your map is blank — for now"
            hint="Log a workout with exercises and sets, and each muscle you hit lights up here."
            action={<Button title="Start a workout" onPress={() => router.push('/workout')} />}
          />
        </Card>
      )}

      {data && !neverTrained && (
        <>
          <Card style={{ gap: space(4), paddingVertical: space(5) }}>
            <BodyMap values={values} mode={mode} size={mapSize} selected={selected} onPressMuscle={setSelected} />
            <MuscleLegend mode={mode} />
            <Text variant="caption" tone="faint" style={{ textAlign: 'center' }}>Tap a muscle for its top exercises.</Text>
          </Card>

          {neglected.length > 0 && (
            <Card style={{ gap: space(3), borderColor: colors.warningBorder, backgroundColor: colors.warningSurface }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(2) }}>
                <Ionicons name="alert-circle" size={18} color={colors.warning} />
                <Text variant="heading" style={{ flex: 1 }}>Neglected</Text>
                <Text variant="caption" tone="muted">0 sets in {days}d</Text>
              </View>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space(2) }}>
                {neglected.map((s) => (
                  <Pressable
                    key={s.muscle}
                    onPress={() => setSelected(s.muscle)}
                    style={({ pressed }) => ({ paddingHorizontal: space(3), paddingVertical: space(1.5), borderRadius: radius.pill, borderWidth: 1, borderColor: colors.border, backgroundColor: pressed ? colors.surface3 : colors.surface2 })}
                  >
                    <Text variant="captionStrong">{MUSCLE_LABELS[s.muscle]}</Text>
                  </Pressable>
                ))}
              </View>
            </Card>
          )}

          <Card style={{ paddingHorizontal: space(3), gap: 0 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: space(1), paddingBottom: space(2) }}>
              <Text variant="label" tone="muted">Ranked</Text>
              <Text variant="label" tone="muted">Recovery · last</Text>
            </View>
            {ranked.map((s, i) => (
              <MuscleRow key={s.muscle} stat={s} rank={i + 1} total={totalSets} mode={mode} value={values[s.muscle] ?? 0} onPress={() => setSelected(s.muscle)} />
            ))}
          </Card>
        </>
      )}

      <MuscleSheet muscle={selected} stat={selectedStat} days={days} onClose={() => setSelected(null)} />
    </Screen>
  )
}
