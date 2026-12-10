import { Ionicons } from '@expo/vector-icons'
import { View } from 'react-native'
import { Text } from '@/components/ui'
import { type StreakStatus, WEEK_MEDALS } from '@/features/engagement/types'
import { colors, radius, space } from '@/theme'
import { Sheet } from './Sheet'
import { ICE } from './StreakBanner'

function freezeLine(s: StreakStatus) {
  if (s.freezes >= 2) return 'Freezes full (2/2). Miss a day and one can save your streak, no harm done.'
  if (s.freezes === 1) return '1 freeze banked. Every 7th workout day of a streak earns another (max 2).'
  return 'No freezes yet. Every 7th workout day of a streak earns one (max 2).'
}

const RULES: { icon: keyof typeof Ionicons.glyphMap; text: string }[] = [
  { icon: 'flame', text: 'Your day streak grows by one every day you post a workout.' },
  { icon: 'moon', text: 'Planned rest days (set in your profile) never break it. Recovery is part of training.' },
  { icon: 'time', text: 'Today isn’t over until local midnight, so you always have until then.' },
  { icon: 'snow', text: 'Missed a day? A banked freeze can save the streak the next day.' },
  { icon: 'calendar', text: 'Your week streak counts weeks in a row where you hit your weekly workout target.' },
]

export function StreaksSheet({ visible, onClose, status, streak }: { visible: boolean; onClose: () => void; status?: StreakStatus; streak: number }) {
  return (
    <Sheet visible={visible} onClose={onClose} title="How streaks work">
      <View style={{ flexDirection: 'row', gap: space(3) }}>
        <View style={{ flex: 1, backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, padding: space(4) }}>
          <Text variant="number">{streak}</Text>
          <Text variant="caption" tone="muted">day streak</Text>
        </View>
        <View style={{ flex: 1, backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, padding: space(4) }}>
          <Text variant="number">{status?.week_streak ?? 0}</Text>
          <Text variant="caption" tone="muted">week streak</Text>
        </View>
        <View style={{ flex: 1, backgroundColor: '#0F1A20', borderRadius: radius.lg, borderWidth: 1, borderColor: 'rgba(127,211,255,0.3)', padding: space(4) }}>
          <Text variant="number" style={{ color: ICE }}>{status?.freezes ?? 0}/2</Text>
          <Text variant="caption" tone="muted">❄️ freezes</Text>
        </View>
      </View>
      {status && <Text variant="bodyStrong">{freezeLine(status)}</Text>}
      {status && (
        <Text variant="caption" tone="muted">
          This week: {status.week_days}/{status.week_goal} workout days{status.week_days >= status.week_goal ? ' — target hit ✅' : ` — ${status.week_goal - status.week_days} to go`}
        </Text>
      )}

      <View style={{ gap: space(3) }}>
        {RULES.map((r) => (
          <View key={r.text} style={{ flexDirection: 'row', gap: space(3), alignItems: 'flex-start' }}>
            <Ionicons name={r.icon} size={18} color={r.icon === 'snow' ? ICE : colors.accent} style={{ marginTop: 2 }} />
            <Text variant="body" style={{ flex: 1 }}>{r.text}</Text>
          </View>
        ))}
      </View>

      <View style={{ gap: space(2.5) }}>
        <Text variant="heading">Week-streak medals</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space(2) }}>
          {WEEK_MEDALS.map((m) => {
            const got = (status?.week_streak ?? 0) >= m.weeks
            return (
              <View key={m.name} style={{ alignItems: 'center', gap: space(1), width: 58, opacity: got ? 1 : 0.45 }}>
                <View style={{ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: got ? 'rgba(255,255,255,0.06)' : colors.surface2, borderWidth: 1.5, borderColor: got ? m.color : colors.border }}>
                  <Ionicons name={got ? 'medal' : 'lock-closed'} size={got ? 22 : 16} color={got ? m.color : colors.faint} />
                </View>
                <Text variant="label" tone={got ? 'default' : 'faint'} style={{ letterSpacing: 0.4 }}>{m.weeks} wk</Text>
              </View>
            )
          })}
        </View>
      </View>
    </Sheet>
  )
}
