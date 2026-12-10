import { supabase } from '@/lib/supabase'
import type { Comment, Reaction, ReportReason, ReportTarget } from './types'

// ---------------------------------------------------------------- reactions

/** Everyone who reacted to a workout (RLS: squadmates of the owner only). */
export async function listReactions(checkinId: string): Promise<Reaction[]> {
  const { data, error } = await supabase
    .from('checkin_reactions')
    .select('emoji, user_id, created_at, profiles(display_name, avatar_url)')
    .eq('checkin_id', checkinId)
    .order('created_at')
  if (error) throw error
  return (data as any[]).map((r) => ({
    emoji: r.emoji,
    user_id: r.user_id,
    display_name: r.profiles?.display_name ?? 'Member',
    avatar_url: r.profiles?.avatar_url ?? null,
  }))
}

export async function addReaction(checkinId: string, userId: string, emoji: string) {
  const { error } = await supabase
    .from('checkin_reactions')
    .upsert({ checkin_id: checkinId, user_id: userId, emoji }, { onConflict: 'checkin_id,user_id,emoji', ignoreDuplicates: true })
  if (error) throw error
}

export async function removeReaction(checkinId: string, userId: string, emoji: string) {
  const { error } = await supabase.from('checkin_reactions').delete().eq('checkin_id', checkinId).eq('user_id', userId).eq('emoji', emoji)
  if (error) throw error
}

// ---------------------------------------------------------------- comments

export async function listComments(checkinId: string, userId: string | undefined): Promise<Comment[]> {
  const { data, error } = await supabase
    .from('checkin_comments')
    .select('id, checkin_id, user_id, body, created_at, profiles!checkin_comments_user_id_fkey(display_name, avatar_url), comment_likes(user_id)')
    .eq('checkin_id', checkinId)
    .order('created_at')
    .limit(200)
  if (error) throw error
  return (data as any[]).map((c) => {
    const likes = (c.comment_likes ?? []) as { user_id: string }[]
    return {
      id: c.id,
      checkin_id: c.checkin_id,
      user_id: c.user_id,
      body: c.body,
      created_at: c.created_at,
      display_name: c.profiles?.display_name ?? 'Member',
      avatar_url: c.profiles?.avatar_url ?? null,
      like_count: likes.length,
      liked_by_me: !!userId && likes.some((l) => l.user_id === userId),
    }
  })
}

export async function postComment(checkinId: string, userId: string, body: string) {
  const { error } = await supabase.from('checkin_comments').insert({ checkin_id: checkinId, user_id: userId, body: body.trim() })
  if (error) throw error
}

/** Soft delete (author, or the owner of the workout). */
export async function deleteComment(id: string) {
  const { error } = await supabase.rpc('delete_comment', { p_id: id })
  if (error) throw error
}

export async function likeComment(commentId: string, userId: string) {
  const { error } = await supabase
    .from('comment_likes')
    .upsert({ comment_id: commentId, user_id: userId }, { onConflict: 'comment_id,user_id', ignoreDuplicates: true })
  if (error) throw error
}

export async function unlikeComment(commentId: string, userId: string) {
  const { error } = await supabase.from('comment_likes').delete().eq('comment_id', commentId).eq('user_id', userId)
  if (error) throw error
}

// ---------------------------------------------------------------- reports

/** Files a report for the moderation queue. Insert only: members can't read reports back (admins only). */
export async function fileReport(userId: string, input: { targetType: ReportTarget; targetId: string; reason: ReportReason; details?: string }) {
  const details = input.details?.trim()
  const reason = (details ? `${input.reason}: ${details}` : input.reason).slice(0, 500)
  const { error } = await supabase.from('reports').insert({ reporter_id: userId, target_type: input.targetType, target_id: input.targetId, reason })
  if (error) throw error
}
