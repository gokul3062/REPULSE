import { Ionicons } from '@expo/vector-icons'
import { useState } from 'react'
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Button, Chip, ErrorText, Input, Text } from '@/components/ui'
import { errorMessage } from '@/lib/errors'
import { haptics } from '@/lib/haptics'
import { colors, MAX_WIDTH, radius, space } from '@/theme'
import { useStartBreak } from '../hooks'
import { PAUSE_LENGTHS, PAUSE_REASONS, type Pause, type PauseReason } from '../types'

/**
 * "Take a break" sheet: reason, length (1, 3, 7, 14 days or open-ended) and an optional private note.
 * Starts today; when a break is already running it is updated instead.
 */
export function TakeABreakSheet({ visible, onClose, current }: { visible: boolean; onClose: () => void; current?: Pause | null }) {
  const insets = useSafeAreaInsets()
  const start = useStartBreak()
  const [reason, setReason] = useState<PauseReason>(current?.reason ?? 'sick')
  const [days, setDays] = useState<number | null>(3)
  const [note, setNote] = useState(current?.note ?? '')

  const close = () => {
    start.reset()
    onClose()
  }

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={close}>
      <KeyboardAvoidingView style={styles.dim} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Pressable accessibilityLabel="Close" style={{ flex: 1 }} onPress={close} />
        <View style={[styles.sheet, { paddingBottom: space(4) + insets.bottom }]}>
          <View style={styles.header}>
            <Text variant="title" style={{ flex: 1 }}>{current ? 'Change your break' : 'Take a break 🌿'}</Text>
            <Pressable accessibilityLabel="Close" hitSlop={10} onPress={close}>
              <Ionicons name="close" size={24} color={colors.muted} />
            </Pressable>
          </View>
          <ScrollView contentContainerStyle={{ gap: space(4) }} keyboardShouldPersistTaps="handled">
            <Text tone="muted">Rest is part of training. While you’re on a break your streak is safe, you’re left out of the rankings, nobody can nudge you, and the squad goal doesn’t count you.</Text>

            <View style={{ gap: space(2) }}>
              <Text variant="label" tone="muted">What’s going on?</Text>
              <View style={styles.wrap}>
                {PAUSE_REASONS.map((r) => (
                  <Chip key={r.value} label={`${r.emoji}  ${r.label}`} selected={reason === r.value} onPress={() => setReason(r.value)} />
                ))}
              </View>
              <Text variant="caption" tone="faint">Only you see the reason. Your squad just sees “on a break”.</Text>
            </View>

            <View style={{ gap: space(2) }}>
              <Text variant="label" tone="muted">How long?</Text>
              <View style={styles.wrap}>
                {PAUSE_LENGTHS.map((l) => (
                  <Chip key={l.label} label={l.label} selected={days === l.value} onPress={() => setDays(l.value)} />
                ))}
              </View>
              <Text variant="caption" tone="faint">You can end it early any time.</Text>
            </View>

            <Input label="Note to self (optional)" placeholder="e.g. physio on Thursday" value={note} onChangeText={setNote} maxLength={280} />

            <ErrorText error={start.error ? errorMessage(start.error) : null} />
            <Button
              title={current ? 'Update my break' : 'Start my break'}
              loading={start.isPending}
              onPress={() =>
                start.mutate(
                  { days, reason, note },
                  {
                    onSuccess: () => {
                      haptics.success()
                      close()
                    },
                  },
                )
              }
            />
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  )
}

const styles = StyleSheet.create({
  dim: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)' },
  sheet: {
    width: '100%',
    maxWidth: MAX_WIDTH,
    maxHeight: '90%',
    alignSelf: 'center',
    backgroundColor: colors.bgElevated,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    padding: space(4),
    gap: space(3),
  },
  header: { flexDirection: 'row', alignItems: 'center', gap: space(3) },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space(2) },
})
