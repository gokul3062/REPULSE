import { router } from 'expo-router'
import { useState } from 'react'
import { Button, ErrorText, Input, Text } from '@/components/ui'
import { errorMessage } from '@/lib/errors'
import { updatePassword } from '../api'
import { useAuth } from '../AuthProvider'
import { AuthLayout } from '../components/AuthLayout'
import { TextLink } from '../components/TextLink'

/** Landing page of the password-reset email. The link signs the user in with a recovery session. */
export function ResetPasswordScreen() {
  const { session } = useAuth()
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function submit() {
    if (password !== confirm) return setError('Passwords do not match.')
    setBusy(true)
    setError(null)
    try {
      await updatePassword(password)
      router.replace('/')
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  if (!session) {
    return (
      <AuthLayout title="Link expired" subtitle="Open the latest reset email again, or request a new link.">
        <TextLink tone="accent" label="Request a new link" onPress={() => router.replace('/forgot-password')} />
      </AuthLayout>
    )
  }

  return (
    <AuthLayout title="Choose a new password">
      <Input label="New password" value={password} onChangeText={setPassword} secureTextEntry autoComplete="new-password" />
      <Input label="Confirm password" value={confirm} onChangeText={setConfirm} secureTextEntry autoComplete="new-password" onSubmitEditing={submit} />
      <ErrorText error={error} />
      <Button title="Update password" loading={busy} disabled={password.length < 6} onPress={submit} />
      <Text variant="caption" tone="muted" style={{ textAlign: 'center' }}>Minimum 6 characters.</Text>
    </AuthLayout>
  )
}
