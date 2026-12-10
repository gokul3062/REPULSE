import { useQuery } from '@tanstack/react-query'
import { router } from 'expo-router'
import { useState } from 'react'
import { View } from 'react-native'
import { Button, ErrorText, Input, Text } from '@/components/ui'
import { errorMessage } from '@/lib/errors'
import { colors, space } from '@/theme'
import { isPlatformBootstrapped, resendConfirmation, signInWithPassword, signUp } from '../api'
import { AuthLayout } from '../components/AuthLayout'
import { TextLink } from '../components/TextLink'

export function LoginScreen() {
  const bootstrapped = useQuery({ queryKey: ['platform-bootstrapped'], queryFn: isPlatformBootstrapped })
  const founderSetup = bootstrapped.data === false
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  async function submit() {
    setBusy(true)
    setError(null)
    setNotice(null)
    try {
      if (founderSetup) {
        const { needsEmailConfirmation } = await signUp({ email: email.trim(), password, displayName: name.trim() })
        if (needsEmailConfirmation) setNotice('Founder account created. Confirm your email, then sign in.')
      } else {
        await signInWithPassword(email.trim(), password)
      }
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  const unconfirmed = error?.toLowerCase().includes('not confirmed')

  return (
    <AuthLayout
      title={founderSetup ? 'Create the founder account' : 'Welcome back'}
      subtitle={founderSetup ? 'This one-time account owns REPULSE and creates the first squads.' : 'Sign in to your squad.'}
    >
      {founderSetup && <Input label="Your name" value={name} onChangeText={setName} autoCapitalize="words" />}
      <Input label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" autoComplete="email" />
      <Input label="Password" value={password} onChangeText={setPassword} secureTextEntry autoComplete={founderSetup ? 'new-password' : 'password'} onSubmitEditing={submit} />
      <ErrorText error={error} />
      {unconfirmed && (
        <TextLink tone="accent" label="Resend confirmation email" onPress={() => resendConfirmation(email.trim()).then(() => setNotice('Confirmation email sent.')).catch((e) => setError(errorMessage(e)))} />
      )}
      {notice && <Text variant="caption" tone="accent">{notice}</Text>}
      <Button
        title={founderSetup ? 'Create founder account' : 'Sign in'}
        loading={busy}
        disabled={!email || password.length < 6 || (founderSetup && !name.trim())}
        onPress={submit}
      />
      {!founderSetup && (
        <>
          <TextLink label="Forgot password?" onPress={() => router.push('/forgot-password')} />
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(3), marginVertical: space(1) }}>
            <View style={{ flex: 1, height: 1, backgroundColor: colors.border }} />
            <Text variant="caption" tone="faint">New to REPULSE?</Text>
            <View style={{ flex: 1, height: 1, backgroundColor: colors.border }} />
          </View>
          <Button title="Create account" variant="secondary" onPress={() => router.push('/register')} />
          <Text variant="caption" tone="muted" style={{ textAlign: 'center' }}>
            Invite-only: ask your squad admin for an invite link or code.
          </Text>
        </>
      )}
    </AuthLayout>
  )
}
