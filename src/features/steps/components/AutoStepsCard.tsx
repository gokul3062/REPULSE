import { Ionicons } from '@expo/vector-icons'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Platform, View } from 'react-native'
import { Card, Text, Toggle } from '@/components/ui'
import { errorMessage } from '@/lib/errors'
import { haptics } from '@/lib/haptics'
import { colors, hueAlpha, hues, radius, space } from '@/theme'
import { AUTO_STEPS_SOURCE_LABEL, AUTO_STEPS_SUPPORTED, disableAutoSteps, enableAutoSteps, isAutoStepsEnabled } from '../autoSteps'

/**
 * Opt-in automatic step tracking. Nothing is read until the person turns this on; turning it on shows the OS
 * permission prompt (Motion & Fitness on iPhone, Health Connect on Android), then a background sync keeps today's
 * steps up to date. Turning it off stops the background sync immediately.
 */
export function AutoStepsCard() {
  const qc = useQueryClient()
  const { data: enabled = false, refetch } = useQuery({ queryKey: ['auto-steps'], queryFn: isAutoStepsEnabled, enabled: AUTO_STEPS_SUPPORTED })
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState<string | null>(null)
  if (!AUTO_STEPS_SUPPORTED) return null

  const toggle = async (on: boolean) => {
    haptics.tap()
    setBusy(true)
    setNote(null)
    try {
      if (on) {
        const r = await enableAutoSteps()
        if (!r.ok) setNote(r.reason ?? 'Could not turn on step tracking.')
        else haptics.success()
      } else {
        await disableAutoSteps()
      }
      await refetch()
      qc.invalidateQueries({ queryKey: ['steps'] })
    } catch (e) {
      setNote(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card style={{ gap: space(3) }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(3) }}>
        <View style={{ width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: hueAlpha(hues.steps, 0.16) }}>
          <Ionicons name="footsteps" size={18} color={hues.steps} />
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Toggle
            label="Automatic step tracking"
            hint={enabled ? `On · from ${AUTO_STEPS_SOURCE_LABEL}, also in the background` : 'Off · steps are entered by hand'}
            value={enabled}
            onChange={(v) => {
              if (!busy) toggle(v)
            }}
          />
        </View>
      </View>
      {!enabled && (
        <View style={{ padding: space(3), borderRadius: radius.md, backgroundColor: colors.surface2, gap: space(1) }}>
          <Text variant="caption" tone="muted">
            With your permission REPULSE reads only your daily step count from {AUTO_STEPS_SOURCE_LABEL}
            {Platform.OS === 'android' ? ' (including in the background)' : ''} and saves today’s total to your profile. Your squad sees it as set in Privacy. Turn it off any time.
          </Text>
        </View>
      )}
      {note && <Text variant="caption" tone="danger">{note}</Text>}
    </Card>
  )
}
