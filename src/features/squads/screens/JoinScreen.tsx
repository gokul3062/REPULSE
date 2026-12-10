import { Redirect, router, useLocalSearchParams } from 'expo-router'
import { useEffect, useRef, useState } from 'react'
import { View } from 'react-native'
import { Screen } from '@/components/layout/Screen'
import { Button, ErrorText, Spinner, Text } from '@/components/ui'
import { useAuth } from '@/features/auth/AuthProvider'
import { useRedeemInvitation } from '@/features/invitations/hooks'
import { errorMessage } from '@/lib/errors'
import { pendingInvite } from '@/lib/pendingInvite'
import { space } from '@/theme'

/** /join/[code] – signed out: go to invite registration. Signed in: accept the invitation. */
export function JoinScreen() {
  const { code = '' } = useLocalSearchParams<{ code: string }>()
  const { user, loading } = useAuth()
  const redeem = useRedeemInvitation()
  const [error, setError] = useState<string | null>(null)
  const attempted = useRef(false)

  useEffect(() => {
    if (loading || !user || attempted.current) return
    attempted.current = true
    redeem
      .mutateAsync(code)
      .then(async (squadId) => {
        await pendingInvite.clear()
        router.replace(`/squads/${squadId}`)
      })
      .catch(async (err) => {
        await pendingInvite.clear()
        setError(errorMessage(err))
      })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, user, code])

  if (!loading && !user) return <Redirect href={{ pathname: '/register', params: { token: code } }} />

  return (
    <Screen>
      <View style={{ paddingTop: space(20), gap: space(4), alignItems: 'center' }}>
        {error ? (
          <>
            <ErrorText error={error} />
            <Button title="Go to my squads" onPress={() => router.replace('/squads')} />
          </>
        ) : (
          <>
            <Spinner />
            <Text tone="muted">Joining squad…</Text>
          </>
        )}
      </View>
    </Screen>
  )
}
