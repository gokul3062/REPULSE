import { Ionicons } from '@expo/vector-icons'
import { Pressable, ScrollView, View } from 'react-native'
import { router } from 'expo-router'
import { Avatar, Skeleton, Text } from '@/components/ui'
import { useSendNudge } from '@/features/engagement/hooks'
import type { PulseMember } from '@/features/engagement/types'
import { errorMessage } from '@/lib/errors'
import { haptics } from '@/lib/haptics'
import { colors, hues, space } from '@/theme'

const AVATAR = 48

function Member({ m, pending, onNudge }: { m: PulseMember; pending: boolean; onNudge: (id: string) => void }) {
  const first = m.is_me ? 'You' : m.display_name.split(' ')[0]
  const canNudge = !m.is_me && !m.trained_today && !m.nudged_by_me
  const badge = { position: 'absolute', right: -3, bottom: -3, width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: colors.bg, alignItems: 'center', justifyContent: 'center' } as const
  return (
    <View style={{ width: 62, alignItems: 'center', gap: space(1.5) }}>
      <View style={{ padding: 2, borderRadius: (AVATAR + 8) / 2, borderWidth: 2, borderColor: m.trained_today ? hues.squad : colors.surface3 }}>
        <View style={{ opacity: m.trained_today || m.is_me ? 1 : 0.55 }}>
          <Avatar name={m.display_name} url={m.avatar_url} size={AVATAR} animated={m.is_me} />
        </View>
        {m.trained_today ? (
          <View style={[badge, { backgroundColor: hues.squad }]}>
            <Ionicons name="checkmark" size={12} color={colors.accentText} />
          </View>
        ) : canNudge ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Nudge ${m.display_name} to train`}
            disabled={pending}
            hitSlop={8}
            onPress={() => {
              haptics.tap()
              onNudge(m.user_id)
            }}
            style={[badge, { backgroundColor: colors.text, opacity: pending ? 0.5 : 1 }]}
          >
            <Ionicons name="hand-right" size={11} color={colors.accentText} />
          </Pressable>
        ) : m.nudged_by_me ? (
          <View style={[badge, { backgroundColor: colors.surface3 }]}>
            <Ionicons name="checkmark-done" size={12} color={colors.muted} />
          </View>
        ) : null}
      </View>
      <Text variant="caption" tone={m.trained_today || m.is_me ? 'default' : 'muted'} numberOfLines={1} style={{ fontSize: 12 }}>{first}</Text>
    </View>
  )
}

/** Who in my primary squad has trained today: blue (squad hue) ring = done, grey = not yet (with a friendly nudge). */
export function SquadPulse({ squadId, squadName, members, loading }: { squadId?: string; squadName?: string; members?: PulseMember[]; loading: boolean }) {
  const nudge = useSendNudge()

  if (!loading && (!squadId || !members?.length)) return null
  const sorted = [...(members ?? [])].sort((a, b) => Number(b.is_me) - Number(a.is_me) || Number(b.trained_today) - Number(a.trained_today))
  const trained = sorted.filter((m) => m.trained_today).length
  const total = sorted.length
  const everyone = total > 0 && trained === total

  return (
    <View style={{ gap: space(3) }}>
      <Pressable
        accessibilityRole="link"
        accessibilityLabel={`Open ${squadName ?? 'squad'}`}
        disabled={!squadId}
        onPress={() => squadId && router.navigate({ pathname: '/squads/[squadId]', params: { squadId } })}
        style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: space(2), opacity: pressed ? 0.7 : 1 })}
      >
        <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
          <Text variant="heading" numberOfLines={1}>{squadName ?? 'Your squad'}</Text>
          {loading || !members ? (
            <Skeleton width="45%" height={14} />
          ) : (
            <Text variant="captionStrong" style={{ color: hues.squad }}>{everyone ? 'Everyone showed up today 🔥' : `${trained} of ${total} showed up today`}</Text>
          )}
        </View>
        <Ionicons name="chevron-forward" size={18} color={colors.faint} />
      </Pressable>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -space(5) }} contentContainerStyle={{ gap: space(2), paddingHorizontal: space(5) }}>
        {loading || !members
          ? [0, 1, 2, 3, 4].map((i) => (
              <View key={i} style={{ width: 62, alignItems: 'center', gap: space(1.5) }}>
                <Skeleton width={AVATAR + 8} height={AVATAR + 8} r={(AVATAR + 8) / 2} />
                <Skeleton width={40} height={10} />
              </View>
            ))
          : sorted.map((m) => (
              <Member
                key={m.user_id}
                m={m}
                pending={nudge.isPending && nudge.variables?.toUser === m.user_id}
                onNudge={(id) => nudge.mutate({ toUser: id, squadId }, { onSuccess: () => haptics.success() })}
              />
            ))}
      </ScrollView>
      {nudge.error && <Text variant="caption" tone="danger">{errorMessage(nudge.error)}</Text>}
    </View>
  )
}
