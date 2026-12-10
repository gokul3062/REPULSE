import { router, useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { View } from 'react-native'
import { Button, Card, ErrorText, Input, Spinner, Text } from '@/components/ui'
import { useInvitationCheck } from '@/features/invitations/hooks'
import { tokenFromInput } from '@/features/invitations/api'
import { STATUS_COPY } from '@/features/invitations/types'
import { errorMessage } from '@/lib/errors'
import { pendingInvite } from '@/lib/pendingInvite'
import { space } from '@/theme'
import { signUp } from '../api'
import { AuthLayout } from '../components/AuthLayout'
import { TextLink } from '../components/TextLink'

/** Invite-only registration (§5A): validate the token first, then create the account. */
export function RegisterScreen() {
  const params = useLocalSearchParams<{ token?: string }>()
  const [tokenInput, setTokenInput] = useState(params.token ?? '')
  const token = tokenFromInput(params.token ?? tokenInput)
  const check = useInvitationCheck(params.token ? token : '')
  const [manualToken, setManualToken] = useState<string | null>(null)
  const manualCheck = useInvitationCheck(manualToken ?? '')
  const invite = params.token ? check : manualCheck

  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const activeToken = params.token ? token : manualToken
  const valid = invite.data?.status === 'valid'

  async function submit() {
    if (!activeToken) return
    setBusy(true)
    setError(null)
    try {
      const { needsEmailConfirmation } = await signUp({ email: email.trim(), password, displayName: name.trim(), inviteToken: activeToken })
      if (needsEmailConfirmation) setNotice('Account created. Confirm your email, then sign in.')
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthLayout title="Join your squad" subtitle="REPULSE is invite-only. Your invitation links you straight to your squad.">
      {!activeToken && (
        <View style={{ gap: space(3) }}>
          <Input label="Invitation link or code" value={tokenInput} onChangeText={setTokenInput} autoCapitalize="none" placeholder="https://…/join/abc123" />
          <Button title="Check invitation" variant="secondary" disabled={!tokenInput.trim()} onPress={() => setManualToken(tokenFromInput(tokenInput))} />
        </View>
      )}

      {invite.isLoading && <Spinner />}
      {invite.data && !valid && (
        <>
          <ErrorText error={STATUS_COPY[invite.data.status]} />
          <TextLink label="Try a different link" onPress={() => { setManualToken(null); router.setParams({ token: undefined }) }} />
        </>
      )}

      {valid && invite.data && (
        <>
          <Card accent style={{ gap: space(1) }}>
            <Text variant="label" tone="accent">You’re invited</Text>
            <Text variant="heading">{invite.data.squad_name}</Text>
            {invite.data.inviter_name && <Text variant="caption" tone="muted">Invited by {invite.data.inviter_name}</Text>}
          </Card>
          <Input label="Full name" value={name} onChangeText={setName} autoCapitalize="words" />
          <Input label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" autoComplete="email" />
          <Input label="Password (min 6 characters)" value={password} onChangeText={setPassword} secureTextEntry autoComplete="new-password" onSubmitEditing={submit} />
          <ErrorText error={error} />
          {notice && <Text variant="caption" tone="accent">{notice}</Text>}
          <Button title="Create account & join" loading={busy} disabled={!name.trim() || !email || password.length < 6} onPress={submit} />
          <TextLink
            label="Already have an account? Sign in to join"
            onPress={async () => {
              if (activeToken) await pendingInvite.set(activeToken)
              router.replace('/login')
            }}
          />
        </>
      )}
      {!valid && <TextLink label="Back to sign in" onPress={() => router.replace('/login')} />}
    </AuthLayout>
  )
}
