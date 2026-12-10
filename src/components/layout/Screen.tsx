import type { ReactNode } from 'react'
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { colors, MAX_WIDTH, space } from '@/theme'

/** Standard page container: safe area, dark background, centred max-width column (nice on desktop web). */
/** `backdrop` renders full-bleed behind the content (e.g. Home's soft glow) without being clipped by the page padding. */
export function Screen({ children, scroll = true, backdrop }: { children: ReactNode; scroll?: boolean; backdrop?: ReactNode }) {
  const content = <View style={styles.column}>{children}</View>
  return (
    <SafeAreaView edges={['top']} style={styles.safe}>
      {backdrop}
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        {scroll ? (
          <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">{content}</ScrollView>
        ) : (
          <View style={[styles.scroll, { flex: 1 }]}>{content}</View>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  scroll: { paddingHorizontal: space(5), paddingTop: space(4), paddingBottom: space(28) },
  column: { width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center', gap: space(5), flex: 1 },
})
