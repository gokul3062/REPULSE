import { useEffect, useState } from 'react'
import { Button, Card, ErrorText, Text } from '@/components/ui'
import { useAuth } from '@/features/auth/AuthProvider'
import { errorMessage } from '@/lib/errors'
import { space } from '@/theme'
import { disablePush, enablePush, getPushSubscription, isPushSupported } from '../push'

export function PushToggle() {
  const { user } = useAuth()
  const [enabled, setEnabled] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const supported = isPushSupported()

  useEffect(() => {
    if (supported) getPushSubscription().then((s) => setEnabled(!!s)).catch(() => {})
  }, [supported])

  async function toggle() {
    setBusy(true)
    setError(null)
    try {
      if (enabled) await disablePush()
      else await enablePush(user!.id)
      setEnabled(!enabled)
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card style={{ gap: space(3) }}>
      <Text variant="heading">Notifications</Text>
      {supported ? (
        <>
          <Text variant="caption" tone="muted">Get pinged when squadmates check in or message the group.</Text>
          <Button variant={enabled ? 'secondary' : 'primary'} title={enabled ? 'Turn off notifications' : 'Turn on notifications'} loading={busy} onPress={toggle} />
        </>
      ) : (
        <Text variant="caption" tone="muted">
          Not available here yet. On iPhone: open REPULSE from the Home Screen (Share → Add to Home Screen) on iOS 16.4+.
        </Text>
      )}
      <ErrorText error={error} />
    </Card>
  )
}
