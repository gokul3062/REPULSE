import { Text as RNText, type TextProps } from 'react-native'
import { colors, onTint, onTintMuted, type } from '@/theme'

type Variant = keyof typeof type
type Tone = 'default' | 'muted' | 'faint' | 'accent' | 'danger' | 'onAccent' | 'onTint' | 'onTintMuted'

const toneColor: Record<Tone, string> = {
  default: colors.text,
  muted: colors.muted,
  faint: colors.faint,
  accent: colors.accent,
  danger: colors.danger,
  onAccent: colors.accentText,
  onTint,
  onTintMuted,
}

export function Text({ variant = 'body', tone = 'default', style, ...rest }: TextProps & { variant?: Variant; tone?: Tone }) {
  return <RNText {...rest} style={[type[variant], { color: toneColor[tone] }, style]} />
}
