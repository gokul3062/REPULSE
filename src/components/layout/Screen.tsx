import type { ReactNode } from 'react'
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { colors, MAX_WIDTH, space } from '@/theme'

/** Standard page container: safe area, dark background, centred max-width column (nice on desktop web). */
export function Screen({ children, scroll = true }: { children: ReactNode; scroll?: boolean }) {
  const content = <View style={styles.column}>{children}</View>
  return (
    <SafeAreaView edges={['top']} style={styles.safe}>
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
  scroll: { paddingHorizontal: space(4), paddingTop: space(3), paddingBottom: space(28) },
  column: { width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center', gap: space(4), flex: 1 },
})
