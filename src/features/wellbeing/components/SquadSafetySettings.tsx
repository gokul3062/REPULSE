import { Ionicons } from '@expo/vector-icons'
import { View } from 'react-native'
import { Card, ErrorText, Skeleton, Text, Toggle } from '@/components/ui'
import { errorMessage } from '@/lib/errors'
import { colors, radius, space } from '@/theme'
import { useSquadSafety, useUpdateSquadSafety } from '../hooks'
import { KIND_REACTIONS } from '../types'

/** Squad admin settings: kind-only mode (positive reactions only) and the "no body photos" notice. */
export function SquadSafetySettings({ squadId }: { squadId: string }) {
  const { data } = useSquadSafety(squadId)
  const update = useUpdateSquadSafety(squadId)

  if (!data) {
    return (
      <Card style={{ gap: space(3) }}>
        <Skeleton width="40%" height={14} />
        <Skeleton width="80%" height={10} />
      </Card>
    )
  }

  return (
    <Card style={{ gap: space(4) }}>
      <Text variant="label" tone="muted">Squad vibe</Text>
      <Toggle
        label="Kind-only mode"
        hint={`Positive reactions only: ${KIND_REACTIONS.join(' ')}`}
        value={data.kind_mode}
        onChange={(v) => update.mutate({ kind_mode: v })}
      />
      <Toggle
        label="No body photos"
        hint="Shows a gentle reminder when members post: keep photos about the workout, not bodies."
        value={data.no_body_photos}
        onChange={(v) => update.mutate({ no_body_photos: v })}
      />
      <ErrorText error={update.error ? errorMessage(update.error) : null} />
    </Card>
  )
}

/** Posting notice for squads with no_body_photos on. Renders nothing otherwise. */
export function NoBodyPhotosNotice({ squadId }: { squadId: string }) {
  const { data } = useSquadSafety(squadId)
  if (!data?.no_body_photos) return null
  return (
    <View style={{ flexDirection: 'row', gap: space(2), alignItems: 'flex-start', padding: space(3), borderRadius: radius.md, backgroundColor: colors.surface2 }}>
      <Ionicons name="leaf-outline" size={18} color={colors.accent} />
      <Text variant="caption" tone="muted" style={{ flex: 1 }}>This squad keeps photos about the workout: the gym, the kit, the view. Please skip body and progress shots.</Text>
    </View>
  )
}
