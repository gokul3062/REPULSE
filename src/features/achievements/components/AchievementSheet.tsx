import { View } from 'react-native'
import { Text } from '@/components/ui'
import { ProgressBar } from '@/features/home/components/ProgressBar'
import { Sheet } from '@/features/home/components/Sheet'
import { colors, radius, space } from '@/theme'
import { formatDay, progressLine } from '../format'
import { TIER_COLORS, TIER_LABELS, type Achievement } from '../types'
import { Medallion } from './Medallion'

function detailLine(a: Achievement) {
  const c = a.context
  if (a.key === 'first_pr' && c.count) return `${c.count} personal record${c.count === 1 ? '' : 's'} so far${c.last_on ? `, latest on ${formatDay(c.last_on)}` : ''}.`
  if (a.key === 'comeback' && c.on) return `You came back on ${formatDay(c.on)}. That took guts.`
  if (c.on) return `First done on ${formatDay(c.on)}.`
  return null
}

/** Detail for one badge: what it is, when it was earned, or how close you are. */
export function AchievementSheet({ a, onClose }: { a: Achievement | null; onClose: () => void }) {
  const earned = !!a?.earned_at
  const secret = !!a?.hidden && !earned
  const tint = a ? TIER_COLORS[a.tier] : colors.accent
  return (
    <Sheet visible={!!a} onClose={onClose} title={secret ? 'Secret badge' : 'Badge'}>
      {a && (
        <View style={{ alignItems: 'center', gap: space(3) }}>
          <Medallion icon={a.icon} tier={a.tier} earned={earned} secret={secret} progress={a.progressive ? a.progress / 100 : 0} size={112} />
          <View style={{ alignItems: 'center', gap: space(1) }}>
            <Text variant="title" style={{ textAlign: 'center' }}>{a.name}</Text>
            {!secret && (
              <View style={{ borderRadius: radius.pill, borderWidth: 1, borderColor: tint, paddingHorizontal: space(2.5), paddingVertical: 2 }}>
                <Text variant="label" style={{ color: tint, letterSpacing: 1 }}>{TIER_LABELS[a.tier]}</Text>
              </View>
            )}
          </View>
          <Text tone="muted" style={{ textAlign: 'center' }}>{a.description}</Text>

          {earned ? (
            <View style={{ alignSelf: 'stretch', gap: space(1), padding: space(3), borderRadius: radius.md, backgroundColor: colors.accentDim }}>
              <Text variant="bodyStrong" tone="accent">Earned {formatDay(a.earned_at!)}</Text>
              {detailLine(a) && <Text variant="caption" tone="muted">{detailLine(a)}</Text>}
            </View>
          ) : secret ? (
            <Text variant="caption" tone="faint" style={{ textAlign: 'center' }}>Some badges only reveal themselves once you earn them.</Text>
          ) : a.progressive ? (
            <View style={{ alignSelf: 'stretch', gap: space(2) }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: space(2) }}>
                <Text variant="captionStrong" style={{ flexShrink: 1 }}>{progressLine(a)}</Text>
                <Text variant="captionStrong" tone="muted">{a.progress}%</Text>
              </View>
              <ProgressBar value={a.progress / 100} color={tint} />
              <Text variant="caption" tone="faint">Every session moves this forward.</Text>
            </View>
          ) : (
            <Text variant="caption" tone="faint" style={{ textAlign: 'center' }}>Not yet. It’ll light up the moment it happens.</Text>
          )}
        </View>
      )}
    </Sheet>
  )
}
