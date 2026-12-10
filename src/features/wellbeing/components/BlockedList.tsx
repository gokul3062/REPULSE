import { View } from 'react-native'
import { Avatar, Button, Card, EmptyState, ErrorText, Skeleton, Text } from '@/components/ui'
import { errorMessage } from '@/lib/errors'
import { colors, space } from '@/theme'
import { useBlocks, useSetBlock } from '../hooks'

/** Blocked & muted people, with Unmute / Unblock. */
export function BlockedList() {
  const { data, isLoading, error } = useBlocks()
  const set = useSetBlock()

  if (isLoading) {
    return (
      <Card style={{ flexDirection: 'row', alignItems: 'center', gap: space(3) }}>
        <Skeleton width={36} height={36} r={18} />
        <Skeleton width="40%" height={14} />
      </Card>
    )
  }
  if (error) return <ErrorText error={errorMessage(error)} />
  if (!data?.length) {
    return (
      <Card style={{ padding: 0 }}>
        <EmptyState title="Nobody muted or blocked" hint="Use the ••• menu next to a squadmate to mute or block them. They’re never told." />
      </Card>
    )
  }

  return (
    <Card style={{ padding: 0 }}>
      {data.map((b, i) => (
        <View key={b.user_id} style={{ flexDirection: 'row', alignItems: 'center', gap: space(3), padding: space(3), borderTopWidth: i ? 1 : 0, borderColor: colors.border }}>
          <Avatar name={b.display_name} url={b.avatar_url} size={36} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text variant="bodyStrong" numberOfLines={1}>{b.display_name}</Text>
            <Text variant="caption" tone="muted" numberOfLines={2}>{b.kind === 'block' ? 'Blocked · can’t nudge, react or comment on your posts' : 'Muted · their posts and comments are hidden'}</Text>
          </View>
          <Button
            size="sm"
            variant="secondary"
            title={b.kind === 'block' ? 'Unblock' : 'Unmute'}
            loading={set.isPending && set.variables?.userId === b.user_id}
            onPress={() => set.mutate({ userId: b.user_id, kind: null })}
          />
        </View>
      ))}
      {set.error ? (
        <View style={{ padding: space(3) }}>
          <ErrorText error={errorMessage(set.error)} />
        </View>
      ) : null}
    </Card>
  )
}
