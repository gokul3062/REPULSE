import { View } from 'react-native'
import { Card, ErrorText, Skeleton, Text, Toggle } from '@/components/ui'
import { errorMessage } from '@/lib/errors'
import { colors, space } from '@/theme'
import { useSetHideRank, useSetPrivacy, useWellbeing } from '../hooks'
import { PRIVACY_FIELDS } from '../types'

function Rows({ count }: { count: number }) {
  return (
    <Card style={{ gap: space(4) }}>
      {Array.from({ length: count }, (_, i) => (
        <View key={i} style={{ gap: space(1.5) }}>
          <Skeleton width="45%" height={14} />
          <Skeleton width="75%" height={10} />
        </View>
      ))}
    </Card>
  )
}

/** "Hide my rank": out of the rankings for everyone else, still counted toward the squad goal. */
export function HideRankToggle() {
  const { data } = useWellbeing()
  const set = useSetHideRank()
  if (!data) return <Rows count={1} />
  return (
    <Card style={{ gap: space(2) }}>
      <Toggle
        label="Hide my rank"
        hint={data.hide_rank ? 'Squadmates see “Hidden” instead of your place. You still see yours, and you still count toward the squad goal.' : 'Your place on the squad leaderboards is visible to your squad.'}
        value={data.hide_rank}
        onChange={(v) => set.mutate(v)}
      />
      <ErrorText error={set.error ? errorMessage(set.error) : null} />
    </Card>
  )
}

/** Per-field privacy: each one is "Only me" or "My squad". Nothing is ever public. */
export function PrivacyToggles() {
  const { data } = useWellbeing()
  const set = useSetPrivacy()
  if (!data) return <Rows count={PRIVACY_FIELDS.length} />
  return (
    <Card style={{ padding: 0 }}>
      {PRIVACY_FIELDS.map((f, i) => {
        const shared = data.privacy[f.field] === 'squad'
        return (
          <View key={f.field} style={{ padding: space(4), borderTopWidth: i ? 1 : 0, borderColor: colors.border }}>
            <Toggle
              label={f.label}
              hint={`${shared ? 'Visible to your squad' : 'Only you'} · ${f.hint}`}
              value={shared}
              onChange={(v) => set.mutate({ ...data.privacy, [f.field]: v ? 'squad' : 'private' })}
            />
          </View>
        )
      })}
      {set.error ? (
        <View style={{ padding: space(4), paddingTop: 0 }}>
          <ErrorText error={errorMessage(set.error)} />
        </View>
      ) : null}
      <Text variant="caption" tone="faint" style={{ paddingHorizontal: space(4), paddingBottom: space(4) }}>
        Switched on = shared with people in your squads. Nothing is ever public.
      </Text>
    </Card>
  )
}
