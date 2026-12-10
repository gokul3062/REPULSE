import { Ionicons } from '@expo/vector-icons'
import { router } from 'expo-router'
import { useEffect, useMemo, useState } from 'react'
import { Pressable, View } from 'react-native'
import Animated, { FadeInDown } from 'react-native-reanimated'
import { PageHeader } from '@/components/layout/PageHeader'
import { Screen } from '@/components/layout/Screen'
import { Lottie } from '@/components/motion/Lottie'
import { ProgressRing } from '@/components/motion/SuccessRing'
import { Button, Card, EmptyState, Segmented, Skeleton, Text } from '@/components/ui'
import { ProgressBar } from '@/features/home/components/ProgressBar'
import { celebrate } from '@/lib/celebrate'
import { haptics } from '@/lib/haptics'
import { colors, space } from '@/theme'
import { AchievementSheet } from '../components/AchievementSheet'
import { BadgeTile } from '../components/Medallion'
import { iconFor, progressLine } from '../format'
import { seenToken, useMyAchievements, useSeenAchievements } from '../hooks'
import { GROUPS, type Achievement } from '../types'

type Filter = 'all' | 'earned' | 'locked'
const GAP = space(2)

/** Closest locked badges with visible progress: the "up next" nudges. */
function nextUp(list: Achievement[], n = 3) {
  return list.filter((a) => !a.earned_at && a.progressive && !a.hidden && a.progress > 0).sort((a, b) => b.progress - a.progress).slice(0, n)
}

/** "Your next badge" row: icon, name + progress line, small progress ring on the right. */
function NextRow({ a, first, onPress }: { a: Achievement; first: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${a.name}, ${Math.round(a.progress)}%`}
      onPress={() => {
        haptics.tap()
        onPress()
      }}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: space(3), paddingVertical: space(3), paddingHorizontal: space(3.5), borderTopWidth: first ? 0 : 1, borderColor: colors.border, backgroundColor: pressed ? colors.pressed : 'transparent' })}
    >
      <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: colors.surface2, alignItems: 'center', justifyContent: 'center' }}>
        <Ionicons name={iconFor(a.icon)} size={18} color={colors.muted} />
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text variant="bodyStrong" numberOfLines={1}>{a.name}</Text>
        <Text variant="caption" tone="muted" numberOfLines={1}>{progressLine(a)}</Text>
      </View>
      <ProgressRing value={a.progress / 100} size={40} stroke={4}>
        <Text variant="caption" style={{ fontSize: 10 }}>{Math.round(a.progress)}%</Text>
      </ProgressRing>
    </Pressable>
  )
}

/** /achievements – the trophy cabinet: every badge, lit when earned, with progress rings on the locked ones. */
export function AchievementsScreen() {
  // Measure the real column (page padding changes over time); tiles always fill the row edge to edge.
  const [gridW, setGridW] = useState(0)
  const q = useMyAchievements()
  const list = q.data
  const { fresh, markSeen } = useSeenAchievements(list)
  const [filter, setFilter] = useState<Filter>('all')
  const [open, setOpen] = useState<Achievement | null>(null)

  // Snapshot the unseen badges once per visit so their "New" tags stay while the visit lasts.
  const [highlight, setHighlight] = useState<string[] | null>(null)
  if (highlight === null && fresh !== null) setHighlight(fresh.map(seenToken))
  useEffect(() => {
    if (!highlight?.length) return
    celebrate()
    markSeen(highlight)
  }, [highlight, markSeen])

  const cols = gridW >= 440 ? 4 : 3
  const tileW = gridW ? Math.floor((gridW - GAP * (cols - 1)) / cols) : 96

  const { earned, total, shelves, next } = useMemo(() => {
    const all = list ?? []
    const shown = all.filter((a) => (filter === 'earned' ? !!a.earned_at : filter === 'locked' ? !a.earned_at : true))
    const used = new Set<string>()
    const out = GROUPS.map((g) => {
      const items = shown.filter((a) => g.test(a.key))
      items.forEach((a) => used.add(a.key))
      return { id: g.id as string, title: g.title as string, items }
    })
    out.push({ id: 'secret', title: 'Secrets', items: shown.filter((a) => !used.has(a.key)) })
    return { earned: all.filter((a) => a.earned_at).length, total: all.length, shelves: out.filter((s) => s.items.length), next: nextUp(all) }
  }, [list, filter])

  const highlighted = new Set(highlight ?? [])

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: space(3) }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Back"
          hitSlop={10}
          onPress={() => {
            haptics.tap()
            if (router.canGoBack()) router.back()
            else router.replace('/profile')
          }}
          style={{ paddingTop: space(1) }}
        >
          <Ionicons name="chevron-back" size={26} color={colors.text} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <PageHeader eyebrow="Achievements" title="Trophy cabinet" subtitle="Badges for showing up, lifting heavy and backing your squad." />
        </View>
      </View>

      {q.isLoading ? (
        <View style={{ gap: space(3) }}>
          <Skeleton height={120} r={20} />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: GAP }}>
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} width={tileW} height={140} r={14} />
            ))}
          </View>
        </View>
      ) : q.error || !list ? (
        <EmptyState title="Couldn’t load your badges" hint="Check your connection and try again." action={<Button title="Retry" variant="secondary" onPress={() => q.refetch()} />} />
      ) : (
        <>
          <Card accent style={{ flexDirection: 'row', alignItems: 'center', gap: space(3) }}>
            <Lottie name="trophy" size={72} loop={false} />
            <View style={{ flex: 1, minWidth: 0, gap: space(1.5) }}>
              <Text variant="number">{earned}<Text variant="heading" tone="muted"> / {total}</Text></Text>
              <ProgressBar value={total ? earned / total : 0} height={8} />
              <Text variant="caption" tone="muted" numberOfLines={2}>
                {earned ? 'Badges earned, every one by showing up.' : 'Log a workout to earn your first badge.'}
              </Text>
            </View>
          </Card>

          {next.length > 0 && (
            <View style={{ gap: space(2) }}>
              <Text variant="label" tone="muted">Your next badges</Text>
              <Card style={{ padding: 0, overflow: 'hidden' }}>
                {next.map((a, i) => <NextRow key={a.key} a={a} first={i === 0} onPress={() => setOpen(a)} />)}
              </Card>
            </View>
          )}

          <Segmented<Filter>
            options={[
              { value: 'all', label: 'All' },
              { value: 'earned', label: 'Earned' },
              { value: 'locked', label: 'Locked' },
            ]}
            value={filter}
            onChange={setFilter}
          />

          <View onLayout={(e) => setGridW(Math.floor(e.nativeEvent.layout.width))} style={{ gap: space(5) }}>
            {shelves.length === 0 ? (
              <EmptyState title={filter === 'earned' ? 'Nothing here yet' : 'You’ve earned them all!'} hint={filter === 'earned' ? 'Your first badge is one workout away.' : 'Legend status. Seriously.'} />
            ) : (
              shelves.map((s, si) => (
                <Animated.View key={s.id} entering={FadeInDown.delay(Math.min(si, 5) * 60).duration(360)} style={{ gap: space(2) }}>
                  <Text variant="label" tone="muted">{s.title}</Text>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: GAP }}>
                    {s.items.map((a) => (
                      <BadgeTile key={a.key} a={a} width={tileW} isNew={!!a.earned_at && highlighted.has(seenToken(a))} onPress={() => setOpen(a)} />
                    ))}
                  </View>
                </Animated.View>
              ))
            )}
          </View>
        </>
      )}
      <AchievementSheet a={open} onClose={() => setOpen(null)} />
    </Screen>
  )
}
