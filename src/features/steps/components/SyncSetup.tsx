import { useState } from 'react'
import { View } from 'react-native'
import { Button, Card, ErrorText, Text } from '@/components/ui'
import { env } from '@/lib/env'
import { errorMessage } from '@/lib/errors'
import { colors, radius, space } from '@/theme'
import { useCreateSyncToken } from '../hooks'

/** iPhone: endpoint + personal token for the Apple Shortcuts automation (docs/SETUP.md, Part 7). */
export function SyncSetup() {
  const create = useCreateSyncToken()
  const [token, setToken] = useState<string | null>(null)
  const endpoint = `${env.supabaseUrl}/functions/v1/sync-steps`

  return (
    <Card style={{ gap: space(3) }}>
      <Text variant="heading">Automatic steps (iPhone)</Text>
      <Text variant="caption" tone="muted">Send Apple Health steps to REPULSE with an Apple Shortcut. Guide: docs/SETUP.md, Part 7.</Text>
      {token ? (
        <View style={{ gap: space(2) }}>
          <Text variant="label" tone="muted">Endpoint (POST)</Text>
          <Text variant="caption" selectable style={{ backgroundColor: colors.surface2, borderRadius: radius.sm, padding: space(2) }}>{endpoint}</Text>
          <Text variant="label" tone="muted">Header x-sync-token (shown once)</Text>
          <Text variant="caption" selectable style={{ backgroundColor: colors.surface2, borderRadius: radius.sm, padding: space(2) }}>{token}</Text>
        </View>
      ) : (
        <Button variant="secondary" title="Generate sync token" loading={create.isPending} onPress={async () => setToken(await create.mutateAsync())} />
      )}
      <ErrorText error={create.error ? errorMessage(create.error) : null} />
    </Card>
  )
}
