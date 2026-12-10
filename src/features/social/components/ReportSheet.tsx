import { Ionicons } from '@expo/vector-icons'
import { useState } from 'react'
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Button, ErrorText, Input, OptionCard, Text } from '@/components/ui'
import { errorMessage } from '@/lib/errors'
import { haptics } from '@/lib/haptics'
import { colors, MAX_WIDTH, radius, space } from '@/theme'
import { useReport } from '../hooks'
import { REPORT_REASONS, type ReportReason, type ReportTarget } from '../types'

const NOUN: Record<ReportTarget, string> = { workout: 'workout', comment: 'comment', message: 'message', user: 'member' }

/** Report flow: pick a reason (spam, inappropriate, fake workout, other), optional details, submit. */
export function ReportSheet({ visible, onClose, targetType, targetId }: { visible: boolean; onClose: () => void; targetType: ReportTarget; targetId: string }) {
  const insets = useSafeAreaInsets()
  const report = useReport()
  const [reason, setReason] = useState<ReportReason | null>(null)
  const [details, setDetails] = useState('')

  const close = () => {
    onClose()
    setReason(null)
    setDetails('')
    report.reset()
  }

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={close}>
      <KeyboardAvoidingView style={styles.dim} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Pressable accessibilityLabel="Close report" style={styles.backdrop} onPress={close} />
        <View style={[styles.sheet, { paddingBottom: space(4) + insets.bottom }]}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Text variant="title">Report {NOUN[targetType]}</Text>
            <Pressable accessibilityLabel="Close" hitSlop={10} onPress={close}>
              <Ionicons name="close" size={24} color={colors.muted} />
            </Pressable>
          </View>

          {report.isSuccess ? (
            <View style={{ alignItems: 'center', gap: space(3), paddingVertical: space(6) }}>
              <Ionicons name="shield-checkmark" size={44} color={colors.accent} />
              <Text variant="heading" style={{ textAlign: 'center' }}>Thanks, we’ve got it</Text>
              <Text tone="muted" style={{ textAlign: 'center' }}>An admin will review this report. The person you reported won’t see who sent it.</Text>
              <Button title="Done" onPress={close} style={{ alignSelf: 'stretch' }} />
            </View>
          ) : (
            <ScrollView contentContainerStyle={{ gap: space(3) }} keyboardShouldPersistTaps="handled">
              <Text tone="muted">Why are you reporting this? Reports are private and go to the app admins.</Text>
              {REPORT_REASONS.map((r) => (
                <OptionCard key={r.value} compact title={r.label} subtitle={r.hint} selected={reason === r.value} onPress={() => setReason(r.value)} />
              ))}
              {reason === 'other' && (
                <Input label="Details" placeholder="What’s wrong?" value={details} onChangeText={setDetails} maxLength={400} multiline style={{ minHeight: 80, paddingTop: space(3), textAlignVertical: 'top' }} />
              )}
              <ErrorText error={report.error ? errorMessage(report.error) : null} />
              <Button
                title="Send report"
                variant="danger"
                disabled={!reason || (reason === 'other' && !details.trim())}
                loading={report.isPending}
                onPress={() => reason && report.mutate({ targetType, targetId, reason, details }, { onSuccess: () => haptics.success() })}
              />
            </ScrollView>
          )}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  )
}

const styles = StyleSheet.create({
  dim: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)' },
  backdrop: { flex: 1 },
  sheet: {
    width: '100%',
    maxWidth: MAX_WIDTH,
    maxHeight: '85%',
    alignSelf: 'center',
    backgroundColor: colors.bgElevated,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    padding: space(4),
    gap: space(3),
  },
})
