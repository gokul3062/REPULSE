import { View } from 'react-native'
import { Avatar, Button, Card, Text } from '@/components/ui'
import { useAuth } from '@/features/auth/AuthProvider'
import { MemberActions } from '@/features/wellbeing'
import { colors, space } from '@/theme'
import { useRemoveMember } from '../hooks'
import type { SquadMember } from '../types'

export function MemberList({ squadId, members, canManage }: { squadId: string; members: SquadMember[]; canManage: boolean }) {
  const { user } = useAuth()
  const remove = useRemoveMember(squadId)

  return (
    <Card style={{ padding: 0 }}>
      {members.map((m, i) => (
        <View key={m.user_id} style={{ flexDirection: 'row', alignItems: 'center', gap: space(3), padding: space(3), borderTopWidth: i ? 1 : 0, borderColor: colors.border }}>
          <Avatar name={m.display_name} url={m.avatar_url} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text variant="bodyStrong" numberOfLines={1}>{m.display_name}{m.user_id === user?.id ? '  (you)' : ''}</Text>
            <Text variant="caption" tone={m.role === 'admin' ? 'accent' : 'muted'}>{m.role}</Text>
          </View>
          {canManage && m.user_id !== user?.id && <Button size="sm" variant="ghost" title="Remove" onPress={() => remove.mutate(m.user_id)} />}
          {m.user_id !== user?.id && <MemberActions userId={m.user_id} name={m.display_name} />}
        </View>
      ))}
    </Card>
  )
}
