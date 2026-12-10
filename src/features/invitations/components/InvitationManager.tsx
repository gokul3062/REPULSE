import { Ionicons } from '@expo/vector-icons'
import * as Linking from 'expo-linking'
import { useState } from 'react'
import { Platform, Pressable, Share, View } from 'react-native'
import Animated, { FadeInDown, LinearTransition } from 'react-native-reanimated'
import { Button, Card, Chip, ErrorText, Spinner, Text } from '@/components/ui'
import { errorMessage } from '@/lib/errors'
import { colors, radius, space } from '@/theme'
import { invitationLink } from '../api'
import { useCreateInvitation, useInvitations, useRevokeInvitation } from '../hooks'
import { invitationState, type Invitation } from '../types'

const EXPIRY = [
  { label: '1 day', days: 1 },
  { label: '7 days', days: 7 },
  { label: '30 days', days: 30 },
  { label: 'Never', days: null },
] as const
const USES = [
  { label: '1 person', uses: 1 },
  { label: '5', uses: 5 },
  { label: '20', uses: 20 },
  { label: 'Unlimited', uses: null },
] as const

async function shareInvite(squadName: string, inv: Invitation, via: 'sheet' | 'whatsapp') {
  const link = invitationLink(inv.token)
  const message = `Join my squad "${squadName}" on REPULSE 💪 ${link}`
  if (via === 'whatsapp') return Linking.openURL(`https://wa.me/?text=${encodeURIComponent(message)}`)
  if (Platform.OS === 'web' && typeof navigator !== 'undefined' && !navigator.share) {
    await navigator.clipboard?.writeText(link)
    return
  }
  await Share.share({ message })
}

/** Squad admin / founder: generate, share and revoke invitations (§5O). */
export function InvitationManager({ squadId, squadName }: { squadId: string; squadName: string }) {
  const { data: invites, isLoading } = useInvitations(squadId)
  const create = useCreateInvitation(squadId)
  const revoke = useRevokeInvitation(squadId)
  const [days, setDays] = useState<number | null>(7)
  const [uses, setUses] = useState<number | null>(null)
  const [copied, setCopied] = useState<string | null>(null)
  const [showPast, setShowPast] = useState(false)
  const [showAllActive, setShowAllActive] = useState(false)

  return (
    <Card style={{ gap: space(4) }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(2) }}>
        <Ionicons name="link" size={18} color={colors.accent} />
        <Text variant="heading">Invitations</Text>
      </View>
      <View style={{ gap: space(2) }}>
        <Text variant="label" tone="muted">Expires after</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space(2) }}>
          {EXPIRY.map((e) => <Chip key={e.label} label={e.label} selected={days === e.days} onPress={() => setDays(e.days)} />)}
        </View>
        <Text variant="label" tone="muted" style={{ marginTop: space(2) }}>Can be used by</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space(2) }}>
          {USES.map((u) => <Chip key={u.label} label={u.label} selected={uses === u.uses} onPress={() => setUses(u.uses)} />)}
        </View>
      </View>
      <Button title="Generate invitation link" loading={create.isPending} onPress={() => create.mutate({ expiresInDays: days, maxUses: uses })} />
      <ErrorText error={create.error ? errorMessage(create.error) : revoke.error ? errorMessage(revoke.error) : null} />

      {isLoading && <Spinner />}
      {(() => {
        const all = invites ?? []
        const active = all.filter((inv) => invitationState(inv) === 'active')
        const past = all.filter((inv) => invitationState(inv) !== 'active')
        const shownActive = showAllActive ? active : active.slice(0, 3)
        const row = (inv: Invitation, i: number) => {
          const state = invitationState(inv)
          const isActive = state === 'active'
          return (
            <Animated.View key={inv.id} entering={FadeInDown.delay(Math.min(i, 5) * 40)} layout={LinearTransition} style={{ gap: space(2), padding: space(3), borderRadius: radius.md, backgroundColor: colors.surface2, opacity: isActive ? 1 : 0.55 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space(2) }}>
                <Text variant="caption" selectable numberOfLines={1} style={{ flex: 1 }}>{invitationLink(inv.token)}</Text>
                <Text variant="label" tone={isActive ? 'accent' : 'muted'}>{state}</Text>
              </View>
              <Text variant="caption" tone="muted">
                Used {inv.use_count}{inv.max_uses ? ` / ${inv.max_uses}` : ''} · {inv.expires_at ? `expires ${new Date(inv.expires_at).toLocaleDateString()}` : 'never expires'}
              </Text>
              {isActive && (
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space(2) }}>
                  <Button size="sm" title={copied === inv.id ? 'Copied!' : 'Share'} icon={<Ionicons name="share-outline" size={14} color={colors.accentText} />} onPress={async () => { await shareInvite(squadName, inv, 'sheet'); setCopied(inv.id); setTimeout(() => setCopied(null), 1500) }} />
                  <Button size="sm" variant="secondary" title="WhatsApp" icon={<Ionicons name="logo-whatsapp" size={14} color={colors.success} />} onPress={() => shareInvite(squadName, inv, 'whatsapp')} />
                  <Button size="sm" variant="ghost" title="Revoke" onPress={() => revoke.mutate(inv.id)} />
                </View>
              )}
            </Animated.View>
          )
        }
        return (
          <>
            {all.length > 0 && active.length === 0 && <Text variant="caption" tone="muted">No active invitations. Generate a new link above.</Text>}
            {shownActive.map(row)}
            {active.length > 3 && (
              <Button size="sm" variant="ghost" title={showAllActive ? 'Show fewer' : `Show all ${active.length} active`} onPress={() => setShowAllActive((v) => !v)} />
            )}
            {past.length > 0 && (
              <Pressable accessibilityRole="button" onPress={() => setShowPast((v) => !v)} style={{ flexDirection: 'row', alignItems: 'center', gap: space(2), paddingVertical: space(1) }}>
                <Ionicons name={showPast ? 'chevron-down' : 'chevron-forward'} size={16} color={colors.muted} />
                <Text variant="captionStrong" tone="muted">Past invites ({past.length}) · used, expired or revoked</Text>
              </Pressable>
            )}
            {showPast && past.map(row)}
          </>
        )
      })()}
      {invites?.length === 0 && <Text variant="caption" tone="muted">No invitations yet. Generate one and share it with your squad.</Text>}
    </Card>
  )
}
