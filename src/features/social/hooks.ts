import { useEffect, useId } from 'react'
import { type InfiniteData, type QueryClient, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '@/features/auth/AuthProvider'
import { useProfile } from '@/features/profile/hooks'
import { workoutKeys } from '@/features/workouts/hooks'
import type { Checkin, FeedPage, ReactionCount } from '@/features/workouts/types'
import { supabase } from '@/lib/supabase'
import {
  addReaction,
  deleteComment,
  fileReport,
  likeComment,
  listComments,
  listReactions,
  postComment,
  removeReaction,
  unlikeComment,
} from './api'
import type { Comment, Reaction } from './types'

export const socialKeys = {
  reactions: (checkinId: string) => ['reactions', checkinId] as const,
  comments: (checkinId: string) => ['comments', checkinId] as const,
}

/** Applies `fn` to one check-in inside every cached feed (home + squad feeds, all loaded pages). */
function patchFeedItem(qc: QueryClient, checkinId: string, fn: (c: Checkin) => Checkin) {
  qc.setQueriesData<InfiniteData<FeedPage>>({ queryKey: workoutKeys.feed }, (old) => {
    if (!old?.pages) return old
    return { ...old, pages: old.pages.map((p) => ({ ...p, items: p.items.map((c) => (c.id === checkinId ? fn(c) : c)) })) }
  })
}

function applyReaction(counts: ReactionCount[], emoji: string, on: boolean): ReactionCount[] {
  const found = counts.some((r) => r.emoji === emoji)
  const next = found
    ? counts.map((r) => (r.emoji === emoji ? { ...r, count: r.count + (on ? 1 : -1) } : r))
    : on
      ? [...counts, { emoji, count: 1 }]
      : counts
  return next.filter((r) => r.count > 0).sort((a, b) => b.count - a.count)
}

// ---------------------------------------------------------------- reactions

export function useReactions(checkinId: string) {
  return useQuery({ queryKey: socialKeys.reactions(checkinId), queryFn: () => listReactions(checkinId), enabled: !!checkinId })
}

/** Optimistic toggle: updates every feed copy of the post and the detail "who reacted" list, rolls back on error. */
export function useToggleReaction() {
  const { user } = useAuth()
  const { data: profile } = useProfile()
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ checkinId, emoji, on }: { checkinId: string; emoji: string; on: boolean }) =>
      on ? addReaction(checkinId, user!.id, emoji) : removeReaction(checkinId, user!.id, emoji),
    onMutate: async ({ checkinId, emoji, on }) => {
      await Promise.all([qc.cancelQueries({ queryKey: workoutKeys.feed }), qc.cancelQueries({ queryKey: socialKeys.reactions(checkinId) })])
      const feeds = qc.getQueriesData<InfiniteData<FeedPage>>({ queryKey: workoutKeys.feed })
      const reactions = qc.getQueryData<Reaction[]>(socialKeys.reactions(checkinId))

      patchFeedItem(qc, checkinId, (c) => ({
        ...c,
        reactions: applyReaction(c.reactions ?? [], emoji, on),
        my_reactions: on ? [...new Set([...(c.my_reactions ?? []), emoji])] : (c.my_reactions ?? []).filter((e) => e !== emoji),
      }))
      if (reactions && user) {
        qc.setQueryData<Reaction[]>(
          socialKeys.reactions(checkinId),
          on
            ? [...reactions.filter((r) => !(r.user_id === user.id && r.emoji === emoji)), { emoji, user_id: user.id, display_name: profile?.display_name ?? 'You', avatar_url: profile?.avatar_url ?? null }]
            : reactions.filter((r) => !(r.user_id === user.id && r.emoji === emoji)),
        )
      }
      return { feeds, reactions }
    },
    onError: (_e, { checkinId }, ctx) => {
      ctx?.feeds.forEach(([key, data]) => qc.setQueryData(key, data))
      if (ctx?.reactions) qc.setQueryData(socialKeys.reactions(checkinId), ctx.reactions)
    },
    onSettled: (_d, _e, { checkinId }) => {
      qc.invalidateQueries({ queryKey: socialKeys.reactions(checkinId) })
      // Mark feeds stale without refetching every loaded page right now (the optimistic copy is already right).
      qc.invalidateQueries({ queryKey: workoutKeys.feed, refetchType: 'none' })
    },
  })
}

// ---------------------------------------------------------------- comments

/** Comment thread with live updates (new comments from squadmates appear without refreshing). */
export function useComments(checkinId: string) {
  const { user } = useAuth()
  const qc = useQueryClient()
  const channelId = useId()
  useEffect(() => {
    if (!checkinId) return
    const channel = supabase
      .channel(`comments:${checkinId}:${channelId}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'checkin_comments', filter: `checkin_id=eq.${checkinId}` }, () => {
        qc.invalidateQueries({ queryKey: socialKeys.comments(checkinId) })
        qc.invalidateQueries({ queryKey: workoutKeys.feed, refetchType: 'none' })
      })
      .subscribe()
    return () => {
      supabase.removeChannel(channel)
    }
  }, [checkinId, channelId, qc])
  return useQuery({ queryKey: socialKeys.comments(checkinId), queryFn: () => listComments(checkinId, user?.id), enabled: !!checkinId })
}

export function usePostComment(checkinId: string) {
  const { user } = useAuth()
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: string) => postComment(checkinId, user!.id, body),
    onSuccess: () => {
      patchFeedItem(qc, checkinId, (c) => ({ ...c, comment_count: (c.comment_count ?? 0) + 1 }))
      return qc.invalidateQueries({ queryKey: socialKeys.comments(checkinId) })
    },
  })
}

export function useDeleteComment(checkinId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: deleteComment,
    onMutate: async (id: string) => {
      await qc.cancelQueries({ queryKey: socialKeys.comments(checkinId) })
      const prev = qc.getQueryData<Comment[]>(socialKeys.comments(checkinId))
      if (prev) qc.setQueryData<Comment[]>(socialKeys.comments(checkinId), prev.filter((c) => c.id !== id))
      return { prev }
    },
    onError: (_e, _id, ctx) => {
      if (ctx?.prev) qc.setQueryData(socialKeys.comments(checkinId), ctx.prev)
    },
    onSuccess: () => patchFeedItem(qc, checkinId, (c) => ({ ...c, comment_count: Math.max(0, (c.comment_count ?? 1) - 1) })),
    onSettled: () => qc.invalidateQueries({ queryKey: socialKeys.comments(checkinId) }),
  })
}

export function useToggleCommentLike(checkinId: string) {
  const { user } = useAuth()
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ commentId, on }: { commentId: string; on: boolean }) => (on ? likeComment(commentId, user!.id) : unlikeComment(commentId, user!.id)),
    onMutate: async ({ commentId, on }) => {
      await qc.cancelQueries({ queryKey: socialKeys.comments(checkinId) })
      const prev = qc.getQueryData<Comment[]>(socialKeys.comments(checkinId))
      if (prev) {
        qc.setQueryData<Comment[]>(
          socialKeys.comments(checkinId),
          prev.map((c) => (c.id === commentId && c.liked_by_me !== on ? { ...c, liked_by_me: on, like_count: c.like_count + (on ? 1 : -1) } : c)),
        )
      }
      return { prev }
    },
    onError: (_e, _v, ctx) => {
      if (ctx?.prev) qc.setQueryData(socialKeys.comments(checkinId), ctx.prev)
    },
    onSettled: () => qc.invalidateQueries({ queryKey: socialKeys.comments(checkinId) }),
  })
}

// ---------------------------------------------------------------- reports

export function useReport() {
  const { user } = useAuth()
  return useMutation({ mutationFn: (input: Parameters<typeof fileReport>[1]) => fileReport(user!.id, input) })
}
