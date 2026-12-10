import { Ionicons } from '@expo/vector-icons'
import { Pressable, ScrollView, View } from 'react-native'
import { Avatar, Card, Skeleton, Text } from '@/components/ui'
import { useSendNudge } from '@/features/engagement/hooks'
import type { PulseMember } from '@/features/engagement/types'
import { errorMessage } from '@/lib/errors'
import { haptics } from '@/lib/haptics'
import { colors, radius, space } from '@/theme'

const AVATAR = 48

function Member({ m, pending, onNudge }: { m: PulseMember; pending: boolean; onNudge: (id: string) => void }) {
  const first = m.is_me ? 'You' : m.display_name.split(' ')[0]
  const canNudge = !m.is_me && !m.trained_today
  return (
    <View style={{ width: 64, alignItems: 'center', gap: space(1.5) }}>
      <View style={{ padding: 2.5, borderRadius: (AVATAR + 10) / 2, borderWidth: 2.5, borderColor: m.trained_today ? colors.accent : colors.surface3 }}>
        <View style={{ opacity: m.trained_today || m.is_me ? 1 : 0.6 }}>
          <Avatar name={m.display_name} url={m.avatar_url} size={AVATAR} />
        </View>
        {m.trained_today && (
          <View style={{ position: 'absolute', right: -4, bottom: -2, width: 20, height: 20, borderRadius: 10, backgroundColor: colors.accent, borderWidth: 2, borderColor: colors.surface, alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name="checkmark" size={11} color={colors.accentText} />
          </View>
        )}
      </View>
      <Text variant="caption" tone={m.trained_today ? 'default' : 'muted'} numberOfLines={1} style={{ fontSize: 12 }}>{first}</Text>
      {canNudge &&
        (m.nudged_by_me ? (
          <Text variant="label" tone="faint" style={{ letterSpacing: 0.5 }}>Nudged</Text>
        ) : (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Nudge ${m.display_name}`}
            disabled={pending}
            hitSlop={6}
            onPress={() => {
              haptics.tap()
              onNudge(m.user_id)
            }}
            style={{ borderRadius: radius.pill, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface2, paddingHorizontal: space(2), paddingVertical: 3, opacity: pending ? 0.5 : 1 }}
          >
            <Text variant="label" style={{ letterSpacing: 0.5 }}>Nudge 💪</Text>
          </Pressable>
        ))}
    </View>
  )
}

/** Who in my primary squad has trained today: accent ring = done, grey = not yet (with a friendly nudge). */
export function SquadPulse({ squadId, squadName, members, loading }: { squadId?: string; squadName?: string; members?: PulseMember[]; loading: boolean }) {
  const nudge = useSendNudge()

  if (!loading && (!squadId || !members?.length)) return null
  const sorted = [...(members ?? [])].sort((a, b) => Number(b.is_me) - Number(a.is_me) || Number(b.trained_today) - Number(a.trained_today))
  const trained = sorted.filter((m) => m.trained_today).length
  const total = sorted.length
  const everyone = total > 0 && trained === total

  return (
    <Card style={{ gap: space(3), paddingHorizontal: 0 }}>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: space(2), paddingHorizontal: space(4), flexWrap: 'wrap' }}>
        {loading || !members ? (
          <Skeleton width="60%" height={22} />
        ) : (
          <>
            <Text variant="number" tone="accent" style={{ fontSize: 28, lineHeight: 30 }}>{trained}/{total}</Text>
            <Text variant="bodyStrong" style={{ flexShrink: 1 }} numberOfLines={1}>
              {squadName?.toUpperCase()} trained today
            </Text>
          </>
        )}
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space(2), paddingHorizontal: space(4) }}>
        {loading || !members
          ? [0, 1, 2, 3, 4].map((i) => (
              <View key={i} style={{ width: 64, alignItems: 'center', gap: space(1.5) }}>
                <Skeleton width={AVATAR + 10} height={AVATAR + 10} r={(AVATAR + 10) / 2} />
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
      <Text variant="caption" tone={nudge.error ? 'danger' : 'muted'} style={{ paddingHorizontal: space(4) }}>
        {nudge.error ? errorMessage(nudge.error) : everyone ? 'Full squad showed up today. That’s how it’s done 🔥' : 'Violet ring = trained today. A nudge is a friendly “come train”, max one a day.'}
      </Text>
    </Card>
  )
}
