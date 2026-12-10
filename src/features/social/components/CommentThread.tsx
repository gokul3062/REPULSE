import { Ionicons } from '@expo/vector-icons'
import { useState } from 'react'
import { ActivityIndicator, Pressable, StyleSheet, TextInput, View } from 'react-native'
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated'
import { Avatar, ErrorText, Skeleton, Text } from '@/components/ui'
import { useAuth } from '@/features/auth/AuthProvider'
import { timeAgo } from '@/lib/dates'
import { errorMessage } from '@/lib/errors'
import { haptics } from '@/lib/haptics'
import { colors, fonts, radius, space } from '@/theme'
import { confirmDestructive } from '../confirm'
import { useComments, useDeleteComment, usePostComment, useToggleCommentLike } from '../hooks'
import { COMMENT_MAX, type Comment } from '../types'
import { ActionSheet, type SheetAction } from './ActionSheet'
import { ReportSheet } from './ReportSheet'

/** Live comment thread for one workout, with likes, delete (author / workout owner), report, and a composer. */
export function CommentThread({ checkinId, ownerId }: { checkinId: string; ownerId: string }) {
  const { user } = useAuth()
  const { data: comments, isLoading, error } = useComments(checkinId)
  const del = useDeleteComment(checkinId)
  const like = useToggleCommentLike(checkinId)
  const [menuFor, setMenuFor] = useState<Comment | null>(null)
  const [reporting, setReporting] = useState<string | null>(null)

  const actionsFor = (c: Comment): SheetAction[] => {
    const canDelete = c.user_id === user?.id || ownerId === user?.id
    const list: SheetAction[] = []
    if (canDelete) {
      list.push({ label: 'Delete comment', icon: 'trash-outline', destructive: true, onPress: () => confirmDestructive('Delete this comment?', 'Delete', () => del.mutate(c.id)) })
    }
    if (c.user_id !== user?.id) list.push({ label: 'Report comment', icon: 'flag-outline', onPress: () => setReporting(c.id) })
    return list
  }

  return (
    <View style={{ gap: space(3) }}>
      <Text variant="heading">
        Comments{comments?.length ? <Text variant="heading" tone="muted">{`  ${comments.length}`}</Text> : null}
      </Text>

      {isLoading && (
        <View style={{ gap: space(3) }}>
          {[0, 1].map((i) => (
            <View key={i} style={{ flexDirection: 'row', gap: space(3) }}>
              <Skeleton width={32} height={32} r={16} />
              <View style={{ flex: 1, gap: space(1.5) }}>
                <Skeleton width="30%" height={11} />
                <Skeleton width="80%" height={13} />
              </View>
            </View>
          ))}
        </View>
      )}
      <ErrorText error={error ? errorMessage(error) : del.error ? errorMessage(del.error) : null} />
      {comments?.length === 0 && <Text tone="muted">No comments yet. Drop some encouragement.</Text>}

      {comments?.map((c) => (
        <Animated.View key={c.id} entering={FadeInDown.duration(220)} style={styles.comment}>
          <Avatar name={c.display_name} url={c.avatar_url} size={32} />
          <Pressable style={{ flex: 1, gap: 2 }} onLongPress={() => setMenuFor(c)} delayLongPress={350}>
            <Text variant="caption" tone="muted">
              <Text variant="captionStrong">{c.display_name}</Text>
              {`  ·  ${timeAgo(c.created_at)}`}
            </Text>
            <Text>{c.body}</Text>
          </Pressable>
          <View style={{ alignItems: 'center', gap: space(1) }}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={c.liked_by_me ? 'Unlike comment' : 'Like comment'}
              accessibilityState={{ selected: c.liked_by_me }}
              hitSlop={8}
              onPress={() => {
                haptics.tap()
                like.mutate({ commentId: c.id, on: !c.liked_by_me })
              }}
              style={{ alignItems: 'center' }}
            >
              <Ionicons name={c.liked_by_me ? 'heart' : 'heart-outline'} size={17} color={c.liked_by_me ? colors.accent : colors.faint} />
              {c.like_count > 0 && <Text variant="caption" tone={c.liked_by_me ? 'accent' : 'faint'} style={{ fontVariant: ['tabular-nums'] }}>{c.like_count}</Text>}
            </Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel="Comment options" hitSlop={8} onPress={() => setMenuFor(c)}>
              <Ionicons name="ellipsis-horizontal" size={15} color={colors.faint} />
            </Pressable>
          </View>
        </Animated.View>
      ))}

      <CommentComposer checkinId={checkinId} />

      <ActionSheet visible={!!menuFor} onClose={() => setMenuFor(null)} actions={menuFor ? actionsFor(menuFor) : []} />
      <ReportSheet visible={!!reporting} onClose={() => setReporting(null)} targetType="comment" targetId={reporting ?? ''} />
    </View>
  )
}

function CommentComposer({ checkinId }: { checkinId: string }) {
  const post = usePostComment(checkinId)
  const [body, setBody] = useState('')
  const trimmed = body.trim()
  const canSend = trimmed.length > 0 && trimmed.length <= COMMENT_MAX && !post.isPending

  const send = () => {
    if (!canSend) return
    haptics.tap()
    post.mutate(trimmed, { onSuccess: () => setBody('') })
  }

  return (
    <View style={{ gap: space(2) }}>
      <View style={styles.composer}>
        <TextInput
          value={body}
          onChangeText={setBody}
          placeholder="Add a comment…"
          placeholderTextColor={colors.faint}
          maxLength={COMMENT_MAX}
          multiline
          style={styles.input}
          accessibilityLabel="Comment"
          onSubmitEditing={send}
          submitBehavior="submit"
        />
        <Pressable accessibilityRole="button" accessibilityLabel="Send comment" disabled={!canSend} onPress={send} style={[styles.send, !canSend && { opacity: 0.4 }]}>
          {post.isPending ? <ActivityIndicator color={colors.accentText} size="small" /> : <Ionicons name="arrow-up" size={18} color={colors.accentText} />}
        </Pressable>
      </View>
      {body.length > COMMENT_MAX - 80 && (
        <Animated.View entering={FadeIn}>
          <Text variant="caption" tone={body.length >= COMMENT_MAX ? 'danger' : 'faint'} style={{ textAlign: 'right' }}>{`${body.length}/${COMMENT_MAX}`}</Text>
        </Animated.View>
      )}
      <ErrorText error={post.error ? errorMessage(post.error) : null} />
    </View>
  )
}

const styles = StyleSheet.create({
  comment: { flexDirection: 'row', alignItems: 'flex-start', gap: space(3) },
  composer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: space(2),
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    padding: space(1.5),
    paddingLeft: space(4),
  },
  input: { flex: 1, minHeight: 40, maxHeight: 120, paddingVertical: space(2.5), color: colors.text, fontSize: 15, fontFamily: fonts.regular },
  send: { width: 38, height: 38, borderRadius: 19, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
})
