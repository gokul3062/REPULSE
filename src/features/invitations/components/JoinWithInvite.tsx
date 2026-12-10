import { useState } from 'react'
import { View } from 'react-native'
import { Button, Card, ErrorText, Input, Text } from '@/components/ui'
import { errorMessage } from '@/lib/errors'
import { space } from '@/theme'
import { tokenFromInput } from '../api'
import { useRedeemInvitation } from '../hooks'

/** Signed-in members joining another squad: paste the invitation link or code. */
export function JoinWithInvite({ onJoined }: { onJoined?: (squadId: string) => void }) {
  const [value, setValue] = useState('')
  const redeem = useRedeemInvitation()

  async function submit() {
    const squadId = await redeem.mutateAsync(tokenFromInput(value))
    setValue('')
    onJoined?.(squadId)
  }

  return (
    <Card style={{ gap: space(3) }}>
      <Text variant="heading">Got an invitation?</Text>
      <View style={{ flexDirection: 'row', gap: space(2), alignItems: 'flex-end' }}>
        <View style={{ flex: 1 }}>
          <Input placeholder="Paste invitation link" value={value} onChangeText={setValue} autoCapitalize="none" />
        </View>
        <Button title="Join" variant="secondary" loading={redeem.isPending} disabled={!value.trim()} onPress={submit} />
      </View>
      <ErrorText error={redeem.error ? errorMessage(redeem.error) : null} />
    </Card>
  )
}
