import { Ionicons } from '@expo/vector-icons'
import { useState } from 'react'
import { Pressable } from 'react-native'
import { useAuth } from '@/features/auth/AuthProvider'
import { ActionSheet, type SheetAction } from '@/features/social/components/ActionSheet'
import { ReportSheet } from '@/features/social/components/ReportSheet'
import { confirmDestructive } from '@/features/social/confirm'
import { colors } from '@/theme'
import { useBlocks, useSetBlock } from '../hooks'

/**
 * "•••" button for a squad member row: Mute / Block (and undo), Report. Renders nothing for yourself.
 * Mute hides their posts and comments from you; block also stops their nudges, reactions and comments on your posts.
 * They are never told.
 */
export function MemberActions({ userId, name }: { userId: string; name: string }) {
  const { user } = useAuth()
  const { data: blocks } = useBlocks()
  const set = useSetBlock()
  const [menu, setMenu] = useState(false)
  const [report, setReport] = useState(false)

  if (!user || userId === user.id) return null
  const current = blocks?.find((b) => b.user_id === userId)?.kind ?? null
  const first = name.split(' ')[0] || name

  const actions: SheetAction[] = []
  if (current === 'mute') actions.push({ label: `Unmute ${first}`, icon: 'volume-high-outline', onPress: () => set.mutate({ userId, kind: null }) })
  if (current === null) actions.push({ label: `Mute ${first}`, icon: 'volume-mute-outline', onPress: () => set.mutate({ userId, kind: 'mute' }) })
  if (current === 'block') {
    actions.push({ label: `Unblock ${first}`, icon: 'lock-open-outline', onPress: () => set.mutate({ userId, kind: null }) })
  } else {
    actions.push({
      label: `Block ${first}`,
      icon: 'hand-left-outline',
      destructive: true,
      onPress: () =>
        confirmDestructive(`Block ${first}? Their posts and comments will be hidden from you, and they won’t be able to nudge you or react to your workouts. They won’t be told.`, 'Block', () =>
          set.mutate({ userId, kind: 'block' }),
        ),
    })
  }
  actions.push({ label: 'Report', icon: 'flag-outline', destructive: true, onPress: () => setReport(true) })

  return (
    <>
      <Pressable accessibilityRole="button" accessibilityLabel={`More options for ${name}`} hitSlop={10} onPress={() => setMenu(true)} style={{ padding: 4 }}>
        <Ionicons name="ellipsis-horizontal" size={20} color={colors.muted} />
      </Pressable>
      <ActionSheet visible={menu} onClose={() => setMenu(false)} actions={actions} title={name} />
      <ReportSheet visible={report} onClose={() => setReport(false)} targetType="user" targetId={userId} />
    </>
  )
}
