import { Ionicons } from '@expo/vector-icons'
import { router } from 'expo-router'
import type { ReactNode } from 'react'
import { Pressable, View } from 'react-native'
import { AnimatedNumber, Card, Skeleton, Text } from '@/components/ui'
import { haptics } from '@/lib/haptics'
import { colors, radius, space } from '@/theme'
import { addDays, relativeDay } from '../calc'

/** Section title row with an optional caption and link-style action. */
export function SectionHeader({ title, caption, action, onAction }: { title: string; caption?: string; action?: string; onAction?: () => void }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', marginTop: space(2) }}>
      <View style={{ flex: 1, gap: 2 }}>
        <Text variant="heading">{title}</Text>
        {caption && <Text variant="caption" tone="muted">{caption}</Text>}
      </View>
      {action && (
        <Pressable onPress={onAction} hitSlop={10} style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}>
          <Text variant="captionStrong" tone="accent">{action}</Text>
          <Ionicons name="chevron-forward" size={14} color={colors.accent} />
        </Pressable>
      )}
    </View>
  )
}

/** ▲ 12% / ▼ 8% vs the previous period. */
export function Delta({ pct, prevZeroLabel = 'new', hasCurrent }: { pct: number | null; prevZeroLabel?: string; hasCurrent?: boolean }) {
  if (pct == null) {
    return <Text variant="caption" tone="faint">{hasCurrent ? prevZeroLabel : '—'}</Text>
  }
  const up = pct > 0
  const flat = pct === 0
  const color = flat ? colors.muted : up ? colors.success : colors.danger
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}>
      {!flat && <Ionicons name={up ? 'caret-up' : 'caret-down'} size={11} color={color} />}
      <Text variant="captionStrong" style={{ color }}>{flat ? '±0%' : `${Math.abs(pct)}%`}</Text>
    </View>
  )
}

/** Small KPI with an animated number. */
export function MiniStat({ value, label, format, footer, accent, icon }: { value: number; label: string; format?: (n: number) => string; footer?: ReactNode; accent?: boolean; icon?: ReactNode }) {
  return (
    <Card accent={accent} style={{ flex: 1, minWidth: 140, gap: space(1), padding: space(3.5) }}>
      {icon}
      <AnimatedNumber value={value} format={format} />
      <Text variant="caption" tone="muted" numberOfLines={1}>{label}</Text>
      {footer}
    </Card>
  )
}

export function CardSkeleton({ height = 180 }: { height?: number }) {
  return (
    <Card style={{ gap: space(3) }}>
      <Skeleton width="40%" height={14} />
      <Skeleton height={height} r={radius.md} />
    </Card>
  )
}

/** ‹ Today › day picker (never in the future). */
export function DateStepper({ value, today, onChange }: { value: string; today: string; onChange: (d: string) => void }) {
  const atToday = value >= today
  const step = (n: number) => {
    haptics.tap()
    onChange(addDays(value, n))
  }
  return (
    <View style={{ gap: space(2) }}>
      <Text variant="label" tone="muted">Date</Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surface, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, minHeight: 52 }}>
        <Pressable accessibilityLabel="Previous day" onPress={() => step(-1)} hitSlop={6} style={{ padding: space(3) }}>
          <Ionicons name="chevron-back" size={20} color={colors.text} />
        </Pressable>
        <Text variant="bodyStrong" style={{ flex: 1, textAlign: 'center' }}>{relativeDay(value, today)}</Text>
        <Pressable accessibilityLabel="Next day" disabled={atToday} onPress={() => step(1)} hitSlop={6} style={{ padding: space(3), opacity: atToday ? 0.3 : 1 }}>
          <Ionicons name="chevron-forward" size={20} color={colors.text} />
        </Pressable>
      </View>
    </View>
  )
}

/** Parses user input like "81,5" → 81.5; NaN when invalid. */
export const parseDecimal = (s: string) => (s.trim() ? Number(s.replace(',', '.').trim()) : NaN)

/** One decimal, trailing .0 dropped. */
export const fmt1 = (n: number) => (Math.round(n * 10) / 10).toLocaleString(undefined, { maximumFractionDigits: 1 })

export const compact = (n: number) => (n >= 100_000 ? `${Math.round(n / 1000)}k` : n >= 10_000 ? `${(n / 1000).toFixed(1)}k` : Math.round(n).toLocaleString())

export function BackButton() {
  return (
    <Pressable accessibilityLabel="Back" hitSlop={10} onPress={() => (router.canGoBack() ? router.back() : router.navigate('/'))}>
      <Ionicons name="chevron-back" size={26} color={colors.text} />
    </Pressable>
  )
}
