import { Ionicons } from '@expo/vector-icons'
import { Image } from 'expo-image'
import { Alert, Platform, Pressable, View } from 'react-native'
import { Avatar, Card, Text } from '@/components/ui'
import { useAuth } from '@/features/auth/AuthProvider'
import { timeAgo } from '@/lib/dates'
import { colors, radius, space } from '@/theme'
import { useDeleteWorkout } from '../hooks'
import type { Checkin } from '../types'

function confirm(message: string, onYes: () => void) {
  if (Platform.OS === 'web') {
    if (window.confirm(message)) onYes()
    return
  }
  Alert.alert(message, undefined, [{ text: 'Cancel', style: 'cancel' }, { text: 'Delete', style: 'destructive', onPress: onYes }])
}

function Stat({ icon, value }: { icon: keyof typeof Ionicons.glyphMap; value: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
      <Ionicons name={icon} size={14} color={colors.accent} />
      <Text variant="caption" style={{ fontWeight: '700', fontVariant: ['tabular-nums'] }}>{value}</Text>
    </View>
  )
}

export function CheckinCard({ checkin }: { checkin: Checkin }) {
  const { user } = useAuth()
  const del = useDeleteWorkout()
  const mine = user?.id === checkin.user_id

  return (
    <Card style={{ padding: 0, overflow: 'hidden' }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(3), padding: space(3) }}>
        <Avatar name={checkin.display_name} url={checkin.avatar_url} size={36} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text variant="bodyStrong" numberOfLines={1}>{checkin.display_name}</Text>
          <Text variant="caption" tone="muted" numberOfLines={1}>{timeAgo(checkin.created_at)}{checkin.gym_name ? ` · ${checkin.gym_name}` : ''}</Text>
        </View>
        {checkin.is_sample && (
          <View style={{ borderRadius: radius.pill, paddingHorizontal: space(2), paddingVertical: 2, borderWidth: 1, borderColor: colors.faint }}>
            <Text variant="caption" tone="faint">Sample</Text>
          </View>
        )}
        {checkin.category && (
          <View style={{ backgroundColor: colors.accentDim, borderRadius: radius.pill, paddingHorizontal: space(2.5), paddingVertical: space(1) }}>
            <Text variant="caption" tone="accent" style={{ fontWeight: '700' }}>{checkin.category}</Text>
          </View>
        )}
        {mine && (
          <Pressable accessibilityLabel="Delete workout" hitSlop={10} disabled={del.isPending} onPress={() => confirm('Delete this workout? It will disappear from your squad feed and streak.', () => del.mutate(checkin.id))}>
            <Ionicons name="ellipsis-horizontal" size={18} color={colors.faint} />
          </Pressable>
        )}
      </View>
      {checkin.photo_url && <Image source={{ uri: checkin.photo_url }} style={{ width: '100%', aspectRatio: 4 / 5 }} contentFit="cover" transition={200} />}
      <View style={{ padding: space(3), gap: space(2) }}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space(4) }}>
          {checkin.duration_min ? <Stat icon="time-outline" value={`${checkin.duration_min} min`} /> : null}
          {checkin.calories_kcal ? <Stat icon="flame-outline" value={`${checkin.calories_kcal} kcal`} /> : null}
          {checkin.total_sets > 0 ? <Stat icon="layers-outline" value={`${checkin.total_sets} sets`} /> : null}
          {checkin.total_volume_kg > 0 ? <Stat icon="barbell-outline" value={`${Math.round(checkin.total_volume_kg).toLocaleString()} kg`} /> : null}
          {checkin.distance_km ? <Stat icon="navigate-outline" value={`${checkin.distance_km} km`} /> : null}
        </View>
        {checkin.caption ? <Text>{checkin.caption}</Text> : null}
      </View>
    </Card>
  )
}
