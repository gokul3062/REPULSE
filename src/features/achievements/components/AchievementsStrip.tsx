import { Ionicons } from '@expo/vector-icons'
import { router } from 'expo-router'
import { useMemo, useState } from 'react'
import { Pressable, useWindowDimensions, View } from 'react-native'
import { Card, Skeleton, Text } from '@/components/ui'
import { useAuth } from '@/features/auth/AuthProvider'
import { haptics } from '@/lib/haptics'
import { colors, space } from '@/theme'
import { useMemberAchievements, useMyAchievements } from '../hooks'
import type { Achievement } from '../types'
import { AchievementSheet } from './AchievementSheet'
import { Medallion } from './Medallion'

/**
 * Latest 5 earned badges for a Profile. Without `userId` (or with my own id) it shows mine and links to the cabinet;
 * with a squadmate's id it shows their earned badges (server-checked: squadmates only).
 */
export function AchievementsStrip({ userId, name }: { userId?: string; name?: string }) {
  const { user } = useAuth()
  const mine = !userId || userId === user?.id
  const my = useMyAchievements()
  const theirs = useMemberAchievements(mine ? undefined : userId)
  const [open, setOpen] = useState<Achievement | null>(null)
  const medal = useWindowDimensions().width < 360 ? 44 : 52

  const { latest, earnedCount, total } = useMemo(() => {
    if (mine) {
      const list = my.data ?? []
      const earned = list.filter((a) => a.earned_at).sort((a, b) => (a.earned_at! < b.earned_at! ? 1 : -1))
      return { latest: earned.slice(0, 5), earnedCount: earned.length, total: list.length }
    }
    const list: Achievement[] = (theirs.data ?? []).map((e) => ({
      ...e,
      hidden: false,
      progressive: false,
      repeatable: e.key === 'first_pr',
      sort: 0,
      progress: 100,
      value: Number(e.context?.value ?? 0),
      target: Number(e.context?.target ?? 0),
      context: e.context ?? {},
    }))
    return { latest: list.slice(0, 5), earnedCount: list.length, total: 0 }
  }, [mine, my.data, theirs.data])

  const loading = mine ? my.isLoading : theirs.isLoading
  const goCabinet = () => {
    haptics.tap()
    router.push('/achievements')
  }

  return (
    <Card style={{ gap: space(3) }}>
      <Pressable disabled={!mine} onPress={goCabinet} style={{ flexDirection: 'row', alignItems: 'center', gap: space(2) }} accessibilityRole={mine ? 'button' : undefined}>
        <Ionicons name="trophy" size={16} color={colors.accent} />
        <Text variant="heading" style={{ flex: 1 }} numberOfLines={1}>{mine ? 'Trophy cabinet' : `${name ?? 'Their'} badges`}</Text>
        {earnedCount > 0 && (
          <Text variant="captionStrong" tone="muted" style={{ fontVariant: ['tabular-nums'] }}>{mine ? `${earnedCount}/${total}` : earnedCount}</Text>
        )}
        {mine && <Ionicons name="chevron-forward" size={16} color={colors.muted} />}
      </Pressable>

      {loading ? (
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          {[0, 1, 2, 3, 4].map((i) => (
            <Skeleton key={i} width={medal} height={medal} r={medal / 2} />
          ))}
        </View>
      ) : latest.length === 0 ? (
        <Text variant="caption" tone="muted">
          {mine ? 'Your first badge is one workout away.' : 'No badges yet. Cheer them on!'}
        </Text>
      ) : (
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          {latest.map((a) => (
            <Pressable
              key={a.key}
              accessibilityRole="button"
              accessibilityLabel={a.name}
              onPress={() => {
                haptics.tap()
                setOpen(a)
              }}
              style={{ flex: 1, alignItems: 'center', gap: space(1), minWidth: 0 }}
            >
              <Medallion icon={a.icon} tier={a.tier} earned size={medal} />
              <Text variant="caption" tone="muted" numberOfLines={1} style={{ fontSize: 10, lineHeight: 13, textAlign: 'center' }}>{a.name}</Text>
            </Pressable>
          ))}
          {Array.from({ length: 5 - latest.length }).map((_, i) => (
            <View key={`pad${i}`} style={{ flex: 1 }} />
          ))}
        </View>
      )}
      <AchievementSheet a={open} onClose={() => setOpen(null)} />
    </Card>
  )
}
