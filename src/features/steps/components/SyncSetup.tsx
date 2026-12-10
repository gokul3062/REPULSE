import { Ionicons } from '@expo/vector-icons'
import { useState } from 'react'
import { Platform, Pressable, View } from 'react-native'
import Animated, { FadeIn } from 'react-native-reanimated'
import { Button, Card, ErrorText, Text } from '@/components/ui'
import { env } from '@/lib/env'
import { errorMessage } from '@/lib/errors'
import { haptics } from '@/lib/haptics'
import { colors, hueAlpha, hues, radius, space } from '@/theme'
import { useCreateSyncToken } from '../hooks'

const STEPS: string[] = [
  'Open the Shortcuts app → Automation → + → Time of Day. Pick e.g. 9:00 PM, Daily, then Run Immediately.',
  'Add “Find Health Samples”: Type Steps, Start Date is Today.',
  'Add “Calculate Statistics”: Sum of the samples.',
  'Add “Get Contents of URL”: paste the endpoint, Method POST, add header x-sync-token = your token, Request Body JSON with key steps (Number) = the Sum.',
  'Tap Done, then run it once – allow Health access – and today’s steps appear in REPULSE.',
]

function CopyField({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false)
  const copy = async () => {
    haptics.tap()
    try {
      await navigator.clipboard.writeText(value)
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    } catch {
      // clipboard blocked – the text is still selectable
    }
  }
  return (
    <View style={{ gap: space(1.5) }}>
      <Text variant="label" tone="muted">{label}</Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(2), padding: space(2), paddingLeft: space(3), borderRadius: radius.md, backgroundColor: colors.surface2 }}>
        <Text variant="caption" selectable numberOfLines={2} style={{ flex: 1, minWidth: 0, fontVariant: ['tabular-nums'] }}>{value}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel={`Copy ${label}`} onPress={copy} hitSlop={6} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: space(2.5), height: 32, borderRadius: radius.pill, backgroundColor: copied ? hueAlpha(hues.steps, 0.2) : pressed ? colors.surface3 : colors.surface })}>
          <Ionicons name={copied ? 'checkmark' : 'copy-outline'} size={14} color={copied ? hues.steps : colors.text} />
          <Text variant="captionStrong" style={{ color: copied ? hues.steps : colors.text }}>{copied ? 'Copied' : 'Copy'}</Text>
        </Pressable>
      </View>
    </View>
  )
}

/**
 * Web app on an iPhone: sync Apple Health steps with an Apple Shortcut (the phone app has built-in automatic step
 * tracking instead – see AutoStepsCard – so this only shows on the web). Generates a personal token, shows the
 * endpoint + token with copy buttons, and walks through the Shortcut step by step.
 */
export function SyncSetup() {
  const create = useCreateSyncToken()
  const [token, setToken] = useState<string | null>(null)
  const [open, setOpen] = useState(false)
  const endpoint = `${env.supabaseUrl}/functions/v1/sync-steps`
  if (Platform.OS !== 'web') return null

  return (
    <Card style={{ gap: space(4) }}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        onPress={() => {
          haptics.tap()
          setOpen((o) => !o)
        }}
        style={{ flexDirection: 'row', alignItems: 'center', gap: space(3) }}
      >
        <View style={{ width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: hueAlpha(hues.steps, 0.16) }}>
          <Ionicons name="logo-apple" size={18} color={hues.steps} />
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text variant="bodyStrong">Auto-sync steps from iPhone Health</Text>
          <Text variant="caption" tone="muted" numberOfLines={2}>A 2-minute Apple Shortcut sends your daily steps here. (The phone app does this by itself.)</Text>
        </View>
        <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={18} color={colors.faint} />
      </Pressable>

      {open && (
        <Animated.View entering={FadeIn.duration(200)} style={{ gap: space(4) }}>
          {token ? (
            <View style={{ gap: space(3) }}>
              <CopyField label="Endpoint" value={endpoint} />
              <CopyField label="Your token (shown once)" value={token} />
              <Text variant="caption" tone="muted">Keep the token private – it can post steps to your account. Generating a new one turns the old one off.</Text>
            </View>
          ) : (
            <Button title="Create my sync token" icon={<Ionicons name="key-outline" size={16} color={colors.accentText} />} loading={create.isPending} onPress={async () => setToken(await create.mutateAsync())} />
          )}
          <ErrorText error={create.error ? errorMessage(create.error) : null} />

          <View style={{ gap: space(3) }}>
            {STEPS.map((s, i) => (
              <View key={i} style={{ flexDirection: 'row', gap: space(3) }}>
                <View style={{ width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: hueAlpha(hues.steps, 0.16) }}>
                  <Text variant="captionStrong" style={{ color: hues.steps, fontSize: 12 }}>{i + 1}</Text>
                </View>
                <Text variant="caption" style={{ flex: 1, minWidth: 0, lineHeight: 19 }}>{s}</Text>
              </View>
            ))}
          </View>
        </Animated.View>
      )}
    </Card>
  )
}
