import { router } from 'expo-router'
import { useState } from 'react'
import { Button, ErrorText, Input, Text } from '@/components/ui'
import { errorMessage } from '@/lib/errors'
import { sendPasswordReset } from '../api'
import { AuthLayout } from '../components/AuthLayout'
import { TextLink } from '../components/TextLink'

export function ForgotPasswordScreen() {
  const [email, setEmail] = useState('')
  const [busy, setBusy] = useState(false)
  const [sent, setSent] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function submit() {
    setBusy(true)
    setError(null)
    try {
      await sendPasswordReset(email.trim())
      setSent(true)
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthLayout title="Reset your password" subtitle="We'll email you a link to choose a new password.">
      {sent ? (
        <Text tone="accent" style={{ textAlign: 'center' }}>If an account exists for {email}, a reset link is on its way.</Text>
      ) : (
        <>
          <Input label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" autoComplete="email" onSubmitEditing={submit} />
          <ErrorText error={error} />
          <Button title="Send reset link" loading={busy} disabled={!email.includes('@')} onPress={submit} />
        </>
      )}
      <TextLink label="Back to sign in" onPress={() => router.replace('/login')} />
    </AuthLayout>
  )
}
