import { useState } from 'react'
import { Platform, StyleSheet, TextInput, View, type TextInputProps } from 'react-native'
import { colors, fonts, radius, space } from '@/theme'
import { Text } from './Text'

export function Input({ label, style, ...rest }: TextInputProps & { label?: string }) {
  const [focused, setFocused] = useState(false)
  return (
    <View style={styles.wrap}>
      {label && <Text variant="label" tone="muted" numberOfLines={1}>{label}</Text>}
      <TextInput
        placeholderTextColor={colors.faint}
        {...rest}
        onFocus={(e) => {
          setFocused(true)
          rest.onFocus?.(e)
        }}
        onBlur={(e) => {
          setFocused(false)
          rest.onBlur?.(e)
        }}
        style={[styles.input, focused && styles.focused, style]}
      />
    </View>
  )
}

const styles = StyleSheet.create({
  wrap: { gap: space(2) },
  input: {
    minHeight: 52,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    paddingHorizontal: space(4),
    color: colors.text,
    fontSize: 16,
    fontFamily: fonts.medium,
    // Our accent border is the focus indicator; drop the browser's blue outline on web.
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null),
  },
  focused: { borderColor: colors.accent },
})
