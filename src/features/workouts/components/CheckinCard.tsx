import { Ionicons } from '@expo/vector-icons'
import { Image } from 'expo-image'
import { router } from 'expo-router'
import { useState } from 'react'
import { Pressable, View } from 'react-native'
import { Avatar, Card, Text } from '@/components/ui'
import { useAuth } from '@/features/auth/AuthProvider'
import { confirmDestructive } from '@/features/social/confirm'
import { ReactionBar } from '@/features/social/components/ReactionBar'
import { timeAgo } from '@/lib/dates'
import { colors, radius, space } from '@/theme'
import { useDeleteWorkout } from '../hooks'
import type { Checkin } from '../types'

function Stat({ icon, value }: { icon: keyof typeof Ionicons.glyphMap; value: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
      <Ionicons name={icon} size={14} color={colors.faint} />
      <Text variant="caption" tone="muted" style={{ fontVariant: ['tabular-nums'] }}>{value}</Text>
    </View>
  )
}

function openWorkout(id: string, focus?: 'comments') {
  router.push({ pathname: '/workout/[id]', params: focus ? { id, focus } : { id } })
}

export function CheckinCard({ checkin }: { checkin: Checkin }) {
  const { user } = useAuth()
  const del = useDeleteWorkout()
  const mine = user?.id === checkin.user_id
  const open = () => openWorkout(checkin.id)
  // A broken or missing photo collapses instead of leaving a big empty block.
  const [photoFailed, setPhotoFailed] = useState(false)
  const showPhoto = !!checkin.photo_url && !photoFailed

  return (
    <Card style={{ padding: 0, overflow: 'hidden' }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(3), padding: space(3.5) }}>
        <Pressable accessibilityRole="button" accessibilityLabel={`Open ${checkin.display_name}’s workout`} onPress={open} style={{ flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: space(3) }}>
          <Avatar name={checkin.display_name} url={checkin.avatar_url} size={36} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text variant="bodyStrong" numberOfLines={1}>{checkin.display_name}</Text>
            <Text variant="caption" tone="muted" numberOfLines={1}>{timeAgo(checkin.created_at)}{checkin.gym_name ? ` · ${checkin.gym_name}` : ''}</Text>
          </View>
        </Pressable>
        {checkin.is_sample && (
          <View style={{ borderRadius: radius.pill, paddingHorizontal: space(2), paddingVertical: 2, borderWidth: 1, borderColor: colors.faint }}>
            <Text variant="caption" tone="faint">Sample</Text>
          </View>
        )}
        {checkin.category && (
          <View style={{ backgroundColor: colors.accentDim, borderRadius: radius.pill, paddingHorizontal: space(2.5), paddingVertical: space(1) }}>
            <Text variant="captionStrong" tone="accent">{checkin.category}</Text>
          </View>
        )}
        {mine && (
          <Pressable
            accessibilityLabel="Delete workout"
            hitSlop={10}
            disabled={del.isPending}
            onPress={() => confirmDestructive('Delete this workout? It will disappear from your squad feed and streak.', 'Delete', () => del.mutate(checkin.id))}
          >
            <Ionicons name="ellipsis-horizontal" size={18} color={colors.faint} />
          </Pressable>
        )}
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel="Open workout details" onPress={open}>
        {showPhoto && (
          <View style={{ paddingHorizontal: space(3.5) }}>
            <Image
              source={{ uri: checkin.photo_url! }}
              style={{ width: '100%', aspectRatio: 16 / 10, maxHeight: 240, borderRadius: radius.lg, backgroundColor: colors.surface2 }}
              contentFit="cover"
              transition={200}
              onError={() => setPhotoFailed(true)}
            />
          </View>
        )}
        <View style={{ paddingHorizontal: space(3.5), paddingTop: space(3), gap: space(2) }}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: space(4), rowGap: space(1.5) }}>
            {checkin.duration_min ? <Stat icon="time-outline" value={`${checkin.duration_min} min`} /> : null}
            {checkin.calories_kcal ? <Stat icon="flame-outline" value={`${checkin.calories_kcal} kcal`} /> : null}
            {checkin.total_sets > 0 ? <Stat icon="layers-outline" value={`${checkin.total_sets} sets`} /> : null}
            {checkin.total_volume_kg > 0 ? <Stat icon="barbell-outline" value={`${Math.round(checkin.total_volume_kg).toLocaleString()} kg`} /> : null}
            {checkin.distance_km ? <Stat icon="navigate-outline" value={`${checkin.distance_km} km`} /> : null}
          </View>
          {checkin.caption ? <Text numberOfLines={4}>{checkin.caption}</Text> : null}
        </View>
      </Pressable>
      <View style={{ padding: space(3.5), paddingTop: space(2.5) }}>
        <ReactionBar
          checkinId={checkin.id}
          reactions={checkin.reactions ?? []}
          mine={checkin.my_reactions ?? []}
          commentCount={checkin.comment_count ?? 0}
          onCommentPress={() => openWorkout(checkin.id, 'comments')}
        />
      </View>
    </Card>
  )
}
