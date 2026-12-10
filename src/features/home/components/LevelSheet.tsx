import { Ionicons } from '@expo/vector-icons'
import { View } from 'react-native'
import { Text } from '@/components/ui'
import { LEVEL_TIERS, type Progression, type XpBreakdown } from '@/features/engagement/types'
import { colors, radius, space } from '@/theme'
import { ProgressBar } from './ProgressBar'
import { Sheet } from './Sheet'

type IconName = keyof typeof Ionicons.glyphMap

const SOURCES: { key: keyof XpBreakdown; label: string; icon: IconName }[] = [
  { key: 'workouts', label: 'Workouts', icon: 'barbell' },
  { key: 'streak', label: 'Streak bonus', icon: 'flame' },
  { key: 'missions', label: 'Daily missions', icon: 'flag' },
  { key: 'steps', label: 'Step goals', icon: 'footsteps' },
  { key: 'cheers', label: 'Cheering squadmates', icon: 'heart' },
  { key: 'chat', label: 'Squad chat', icon: 'chatbubbles' },
]

const HOW_TO_EARN: { icon: IconName; text: string; xp: string }[] = [
  { icon: 'barbell', text: 'Log a workout (up to 2 a day)', xp: '50 + 1/min' },
  { icon: 'flame', text: 'Streak bonus per workout day', xp: '10 × streak (max 100)' },
  { icon: 'footsteps', text: 'Hit your daily step goal', xp: '30' },
  { icon: 'flag', text: 'Each daily mission · all three', xp: '10–30 · +50' },
  { icon: 'heart', text: 'React to a squadmate’s workout', xp: '2 (max 20/day)' },
  { icon: 'chatbubbles', text: 'Message your squad', xp: '1 (max 10/day)' },
]

/** Playful but accurate: a pizza slice is ~285 kcal, a marathon is ~42.2 km ≈ 4 h for most people. */
function funFact(t: Progression['totals']) {
  if (!t.workouts) return 'Your first workout unlocks your story here.'
  const hours = Math.round(t.minutes / 60)
  const slices = Math.round(t.kcal / 285)
  const parts = [`${t.workouts.toLocaleString()} ${t.workouts === 1 ? 'workout' : 'workouts'}`, hours >= 1 ? `${hours.toLocaleString()} h trained` : `${t.minutes} min trained`]
  const kcal = t.kcal > 0 ? ` and about ${t.kcal.toLocaleString()} kcal burned${slices >= 1 ? ` (≈ ${slices.toLocaleString()} pizza ${slices === 1 ? 'slice' : 'slices'} 🍕)` : ''}` : ''
  return `${parts.join(', ')}${kcal}.`
}

export function LevelSheet({ visible, onClose, progression: p }: { visible: boolean; onClose: () => void; progression?: Progression }) {
  return (
    <Sheet visible={visible} onClose={onClose} title="Your level">
      {!p ? (
        <Text tone="muted">Loading…</Text>
      ) : (
        <>
          <View style={{ gap: space(2) }}>
            <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: space(3) }}>
              <Text variant="hero" tone="accent">LV {p.level}</Text>
              <View style={{ paddingBottom: space(2), flex: 1 }}>
                <Text variant="title">{p.level_name}</Text>
                <Text variant="caption" tone="muted">{p.xp.toLocaleString()} XP total</Text>
              </View>
            </View>
            <ProgressBar value={p.xp_into_level / Math.max(1, p.xp_for_next)} height={12} />
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: space(2) }}>
              <Text variant="caption" tone="muted">{p.xp_into_level.toLocaleString()} / {p.xp_for_next.toLocaleString()} XP</Text>
              <Text variant="captionStrong">
                {(p.xp_for_next - p.xp_into_level).toLocaleString()} XP to LV {p.level + 1}
                {p.next_level_name !== p.level_name ? ` · ${p.next_level_name}` : ''}
              </Text>
            </View>
            {p.today_xp > 0 && (
              <View style={{ alignSelf: 'flex-start', backgroundColor: colors.accentDim, borderRadius: radius.pill, paddingHorizontal: space(3), paddingVertical: space(1) }}>
                <Text variant="captionStrong" tone="accent">+{p.today_xp.toLocaleString()} XP today</Text>
              </View>
            )}
          </View>

          <View style={{ backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, padding: space(4), gap: space(1) }}>
            <Text variant="label" tone="accent">Lifetime</Text>
            <Text variant="bodyStrong">{funFact(p.totals)}</Text>
          </View>

          <View style={{ gap: space(2.5) }}>
            <Text variant="heading">Where your XP came from</Text>
            {SOURCES.map((s) => {
              const v = p.breakdown[s.key]
              return (
                <View key={s.key} style={{ gap: space(1.5) }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(2.5) }}>
                    <Ionicons name={s.icon} size={16} color={v ? colors.accent : colors.faint} />
                    <Text variant="body" style={{ flex: 1 }}>{s.label}</Text>
                    <Text variant="bodyStrong" tone={v ? 'default' : 'faint'} style={{ fontVariant: ['tabular-nums'] }}>{v.toLocaleString()}</Text>
                  </View>
                  <ProgressBar value={p.xp ? v / p.xp : 0} height={4} delay={250} />
                </View>
              )
            })}
          </View>

          <View style={{ gap: space(2.5) }}>
            <Text variant="heading">How to earn more</Text>
            {HOW_TO_EARN.map((r) => (
              <View key={r.text} style={{ flexDirection: 'row', alignItems: 'center', gap: space(2.5) }}>
                <View style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: colors.surface2, alignItems: 'center', justifyContent: 'center' }}>
                  <Ionicons name={r.icon} size={15} color={colors.accent} />
                </View>
                <Text variant="caption" style={{ flex: 1 }}>{r.text}</Text>
                <Text variant="captionStrong" tone="accent" style={{ maxWidth: '40%', textAlign: 'right' }}>{r.xp}</Text>
              </View>
            ))}
          </View>

          <View style={{ gap: space(2.5) }}>
            <Text variant="heading">Ranks</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space(2) }}>
              {LEVEL_TIERS.map((t, i) => {
                const next = LEVEL_TIERS[i + 1]
                const current = p.level >= t.from && (!next || p.level < next.from)
                const reached = p.level >= t.from
                return (
                  <View
                    key={t.name}
                    style={{
                      paddingHorizontal: space(3),
                      paddingVertical: space(1.5),
                      borderRadius: radius.pill,
                      borderWidth: 1,
                      borderColor: current ? colors.accent : colors.border,
                      backgroundColor: current ? colors.accent : reached ? colors.accentDim : colors.surface,
                    }}
                  >
                    <Text variant="captionStrong" tone={current ? 'onAccent' : reached ? 'accent' : 'faint'}>
                      {t.name} · {t.from}+
                    </Text>
                  </View>
                )
              })}
            </View>
          </View>
        </>
      )}
    </Sheet>
  )
}
