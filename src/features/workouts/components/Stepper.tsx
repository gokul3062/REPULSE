import { Ionicons } from '@expo/vector-icons'
import { Pressable, TextInput, View } from 'react-native'
import { haptics } from '@/lib/haptics'
import { colors, fonts, radius } from '@/theme'
import { fmtNum } from '../session/math'

/**
 * −/+ stepper around an editable number. Steps start from what's shown (typed value, else the placeholder),
 * so one tap on "+" turns last time's 60 into 62.5.
 */
export function Stepper({
  value,
  placeholder,
  onChange,
  step,
  label,
  decimals = true,
  compact,
}: {
  value: string
  placeholder: string
  onChange: (v: string) => void
  step: number
  label: string
  decimals?: boolean
  compact?: boolean
}) {
  const btn = compact ? 28 : 32
  const bump = (dir: 1 | -1) => {
    haptics.tap()
    const base = Number(value || placeholder || 0) || 0
    onChange(fmtNum(Math.max(0, base + dir * step)))
  }
  return (
    <View style={{ flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', height: 44, borderRadius: radius.sm, backgroundColor: colors.surface2 }}>
      <Pressable accessibilityRole="button" accessibilityLabel={`Less ${label}`} onPress={() => bump(-1)} hitSlop={{ top: 6, bottom: 6 }} style={({ pressed }) => ({ width: btn, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: radius.sm, backgroundColor: pressed ? colors.surface3 : 'transparent' })}>
        <Ionicons name="remove" size={18} color={colors.muted} />
      </Pressable>
      <TextInput
        accessibilityLabel={label}
        value={value}
        onChangeText={(v) => onChange(decimals ? v.replace(',', '.').replace(/[^0-9.]/g, '') : v.replace(/[^0-9]/g, ''))}
        placeholder={placeholder || '–'}
        placeholderTextColor={colors.muted}
        keyboardType={decimals ? 'decimal-pad' : 'number-pad'}
        selectTextOnFocus
        maxLength={6}
        style={{ flex: 1, minWidth: 0, height: 44, padding: 0, textAlign: 'center', color: colors.text, fontSize: compact ? 15 : 16, fontFamily: fonts.semibold }}
      />
      <Pressable accessibilityRole="button" accessibilityLabel={`More ${label}`} onPress={() => bump(1)} hitSlop={{ top: 6, bottom: 6 }} style={({ pressed }) => ({ width: btn, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: radius.sm, backgroundColor: pressed ? colors.surface3 : 'transparent' })}>
        <Ionicons name="add" size={18} color={colors.accent} />
      </Pressable>
    </View>
  )
}
