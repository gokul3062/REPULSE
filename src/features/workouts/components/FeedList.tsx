import { View } from 'react-native'
import Animated, { FadeInDown } from 'react-native-reanimated'
import { Lottie } from '@/components/motion/Lottie'
import { Button, Card, EmptyState, ErrorText, PostSkeleton } from '@/components/ui'
import { errorMessage } from '@/lib/errors'
import { space } from '@/theme'
import { useFeed } from '../hooks'
import { CheckinCard } from './CheckinCard'

/**
 * Paginated workout feed (15 per page) with a "Load more" button. Home feed by default, or pass `squadId`
 * for one squad's members. Renders inline (no own scroll view) so it can live inside a `Screen`.
 */
export function FeedList({ squadId, emptyTitle = 'Quiet in here', emptyHint = 'Nobody has posted yet. Be the one who starts it.' }: { squadId?: string; emptyTitle?: string; emptyHint?: string }) {
  const { data: feed, isLoading, error, fetchNextPage, hasNextPage, isFetchingNextPage } = useFeed(squadId)

  return (
    <View style={{ gap: space(4) }}>
      {isLoading && (
        <View style={{ gap: space(3) }}>
          <PostSkeleton />
          <PostSkeleton />
        </View>
      )}
      <ErrorText error={error ? errorMessage(error) : null} />
      {feed?.length === 0 && (
        <Card style={{ borderStyle: 'dashed' }}>
          <Lottie name="empty" width={220} height={96} style={{ alignSelf: 'center', marginTop: space(4) }} />
          <EmptyState title={emptyTitle} hint={emptyHint} />
        </Card>
      )}
      {feed?.map((c, i) => (
        <Animated.View key={c.id} entering={FadeInDown.delay(Math.min(i % 15, 5) * 60)}>
          <CheckinCard checkin={c} />
        </Animated.View>
      ))}
      {hasNextPage && <Button variant="secondary" title="Load more" loading={isFetchingNextPage} onPress={() => fetchNextPage()} />}
    </View>
  )
}
