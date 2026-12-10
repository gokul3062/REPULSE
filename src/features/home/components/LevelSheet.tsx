import { Ionicons } from '@expo/vector-icons'
import { ScrollView, View } from 'react-native'
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated'
import { ProgressRing } from '@/components/motion/SuccessRing'
import { Avatar, Text } from '@/components/ui'
import { LEVEL_TIERS, type Progression, type XpBreakdown } from '@/features/engagement/types'
import { colors, fonts, hueAlpha, hues, radius, space } from '@/theme'
import { Sheet } from './Sheet'

type IconName = keyof typeof Ionicons.glyphMap
const LEVEL = hues.level

/** Each XP source keeps the hue of what it measures, so the split bar reads at a glance. */
const SOURCES: { key: keyof XpBreakdown; label: string; icon: IconName; hue: string }[] = [
  { key: 'workouts', label: 'Workouts', icon: 'barbell', hue: hues.training },
  { key: 'streak', label: 'Streak bonus', icon: 'flame', hue: colors.fire },
  { key: 'missions', label: 'Missions', icon: 'flag', hue: hues.missions },
  { key: 'steps', label: 'Step goals', icon: 'footsteps', hue: hues.steps },
  { key: 'cheers', label: 'Cheers', icon: 'heart', hue: hues.squad },
  { key: 'chat', label: 'Squad chat', icon: 'chatbubbles', hue: hues.rose },
]

const HOW_TO_EARN: { icon: IconName; text: string; xp: string; hue: string }[] = [
  { icon: 'barbell', text: 'Log a workout · up to 2 a day', xp: '50 + 1/min', hue: hues.training },
  { icon: 'flame', text: 'Streak bonus per workout day', xp: '10 × streak', hue: colors.fire },
  { icon: 'footsteps', text: 'Hit your daily step goal', xp: '+30', hue: hues.steps },
  { icon: 'flag', text: 'Each mission · all three +50', xp: '10–30', hue: hues.missions },
  { icon: 'heart', text: 'Cheer a squadmate · max 20/day', xp: '+2', hue: hues.squad },
  { icon: 'chatbubbles', text: 'Message your squad · max 10/day', xp: '+1', hue: hues.rose },
]

function Tile({ value, label, hue, icon }: { value: string; label: string; hue: string; icon: IconName }) {
  return (
    <View style={{ flex: 1, minWidth: 0, gap: space(2), padding: space(3.5), borderRadius: radius.lg, backgroundColor: hueAlpha(hue, 0.1) }}>
      <Ionicons name={icon} size={18} color={hue} />
      <View>
        <Text numberOfLines={1} style={{ fontFamily: fonts.display, fontSize: 26, lineHeight: 28, color: colors.text }}>{value}</Text>
        <Text variant="caption" tone="muted" numberOfLines={1} style={{ fontSize: 12 }}>{label}</Text>
      </View>
    </View>
  )
}

/** Rank journey: every tier on one path – reached (ticked), mine (big, glowing), still to come (locked). */
function Journey({ level }: { level: number }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -space(5) }} contentContainerStyle={{ paddingHorizontal: space(5), alignItems: 'flex-start' }}>
      {LEVEL_TIERS.map((t, i) => {
        const next = LEVEL_TIERS[i + 1]
        const current = level >= t.from && (!next || level < next.from)
        const reached = level >= t.from
        const size = current ? 52 : 38
        return (
          <View key={t.name} style={{ flexDirection: 'row', alignItems: 'flex-start' }}>
            <View style={{ width: 72, alignItems: 'center', gap: space(1.5) }}>
              <View style={{ height: 52, justifyContent: 'center' }}>
                <View
                  style={{
                    width: size,
                    height: size,
                    borderRadius: size / 2,
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: current ? LEVEL : reached ? hueAlpha(LEVEL, 0.18) : colors.surface2,
                    borderWidth: current ? 4 : 0,
                    borderColor: hueAlpha(LEVEL, 0.3),
                  }}
                >
                  <Ionicons name={current ? 'star' : reached ? 'checkmark' : 'lock-closed'} size={current ? 20 : 15} color={current ? colors.accentText : reached ? LEVEL : colors.faint} />
                </View>
              </View>
              <Text variant="captionStrong" numberOfLines={1} style={{ fontSize: 12, color: current ? colors.text : reached ? colors.muted : colors.faint }}>{t.name}</Text>
              <Text variant="label" tone="faint" style={{ letterSpacing: 0.4 }}>LV {t.from}+</Text>
            </View>
            {next && <View style={{ width: 18, height: 2, marginTop: 25, marginHorizontal: -14, borderRadius: 1, backgroundColor: level >= next.from ? hueAlpha(LEVEL, 0.5) : colors.surface3 }} />}
          </View>
        )
      })}
    </ScrollView>
  )
}

/**
 * Your level, as a journey: my character inside the level ring, the rank path, lifetime tiles, where my XP came
 * from (one split bar) and how to earn more. Green = level/XP everywhere in the app.
 */
export function LevelSheet({ visible, onClose, progression: p, name = 'You', avatarUrl }: { visible: boolean; onClose: () => void; progression?: Progression; name?: string; avatarUrl?: string | null }) {
  const sources = p ? SOURCES.map((s) => ({ ...s, value: p.breakdown[s.key] ?? 0 })) : []
  const earned = sources.reduce((a, s) => a + s.value, 0)
  const hours = p ? Math.round(p.totals.minutes / 60) : 0
  const slices = p ? Math.round(p.totals.kcal / 285) : 0

  return (
    <Sheet visible={visible} onClose={onClose} title="Your level">
      {!p ? (
        <Text tone="muted">Loading…</Text>
      ) : (
        <View style={{ gap: space(8) }}>
          {/* Hero */}
          <Animated.View entering={FadeInDown.duration(380)} style={{ alignItems: 'center', gap: space(2) }}>
            <ProgressRing value={p.xp_into_level / Math.max(1, p.xp_for_next)} size={168} stroke={10} color={LEVEL} trackColor={hueAlpha(LEVEL, 0.14)}>
              <Avatar name={name} url={avatarUrl} size={128} animated />
            </ProgressRing>
            <View style={{ marginTop: -space(5), borderRadius: radius.pill, paddingHorizontal: space(3), paddingVertical: 2, backgroundColor: LEVEL, borderWidth: 3, borderColor: colors.bgElevated }}>
              <Text variant="label" tone="onAccent" style={{ letterSpacing: 0.8 }}>LV {p.level}</Text>
            </View>
            <Text variant="display" style={{ fontSize: 40, lineHeight: 42, marginTop: space(1) }}>{p.level_name}</Text>
            <Text variant="body" tone="muted" style={{ textAlign: 'center' }}>
              <Text variant="bodyStrong" style={{ color: LEVEL }}>{(p.xp_for_next - p.xp_into_level).toLocaleString()} XP</Text> to level {p.level + 1}
              {p.next_level_name !== p.level_name ? ` · ${p.next_level_name} next` : ''}
            </Text>
            <View style={{ flexDirection: 'row', gap: space(2), marginTop: space(1) }}>
              {p.today_xp > 0 && (
                <View style={{ borderRadius: radius.pill, paddingHorizontal: space(3), paddingVertical: space(1), backgroundColor: hueAlpha(LEVEL, 0.14) }}>
                  <Text variant="captionStrong" style={{ color: LEVEL }}>+{p.today_xp.toLocaleString()} today</Text>
                </View>
              )}
              <View style={{ borderRadius: radius.pill, paddingHorizontal: space(3), paddingVertical: space(1), backgroundColor: colors.surface2 }}>
                <Text variant="captionStrong" tone="muted">{p.xp.toLocaleString()} XP total</Text>
              </View>
            </View>
          </Animated.View>

          {/* Rank journey */}
          <View style={{ gap: space(3) }}>
            <Text variant="heading">Rank journey</Text>
            <Journey level={p.level} />
          </View>

          {/* Lifetime */}
          <Animated.View entering={FadeIn.delay(120).duration(300)} style={{ gap: space(3) }}>
            <Text variant="heading">Lifetime</Text>
            <View style={{ flexDirection: 'row', gap: space(2.5) }}>
              <Tile value={p.totals.workouts.toLocaleString()} label="workouts" hue={hues.training} icon="barbell-outline" />
              <Tile value={hours >= 1 ? `${hours} h` : `${p.totals.minutes}m`} label="trained" hue={hues.steps} icon="time-outline" />
              <Tile value={p.totals.kcal >= 10_000 ? `${Math.round(p.totals.kcal / 1000)}k` : p.totals.kcal.toLocaleString()} label="kcal burned" hue={hues.missions} icon="flame-outline" />
            </View>
            {slices >= 1 && <Text variant="caption" tone="muted">That’s about {slices.toLocaleString()} pizza {slices === 1 ? 'slice' : 'slices'} worth of energy 🍕</Text>}
          </Animated.View>

          {/* XP sources: one split bar + legend */}
          <View style={{ gap: space(3.5) }}>
            <Text variant="heading">Where your XP came from</Text>
            <View style={{ flexDirection: 'row', height: 14, borderRadius: radius.pill, overflow: 'hidden', gap: 2, backgroundColor: colors.surface2 }}>
              {sources.filter((s) => s.value > 0).map((s) => (
                <View key={s.key} style={{ flex: s.value / Math.max(1, earned), backgroundColor: s.hue }} />
              ))}
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: space(3) }}>
              {sources.map((s) => (
                <View key={s.key} style={{ width: '50%', flexDirection: 'row', alignItems: 'center', gap: space(2), paddingRight: space(2) }}>
                  <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: s.value ? s.hue : colors.surface3 }} />
                  <Text variant="caption" tone="muted" numberOfLines={1} style={{ flex: 1, minWidth: 0 }}>{s.label}</Text>
                  <Text variant="captionStrong" style={{ fontVariant: ['tabular-nums'], color: s.value ? colors.text : colors.faint }}>{s.value.toLocaleString()}</Text>
                </View>
              ))}
            </View>
          </View>

          {/* How to earn */}
          <View style={{ gap: space(3) }}>
            <Text variant="heading">How to earn more</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: space(2.5) }}>
              {HOW_TO_EARN.map((r) => (
                <View key={r.text} style={{ width: '48.5%', gap: space(2), padding: space(3.5), borderRadius: radius.lg, backgroundColor: colors.surface }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                    <View style={{ width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: hueAlpha(r.hue, 0.16) }}>
                      <Ionicons name={r.icon} size={15} color={r.hue} />
                    </View>
                    <Text variant="captionStrong" style={{ color: r.hue }}>{r.xp}</Text>
                  </View>
                  <Text variant="caption" tone="muted" numberOfLines={2} style={{ fontSize: 12, lineHeight: 16 }}>{r.text}</Text>
                </View>
              ))}
            </View>
          </View>
        </View>
      )}
    </Sheet>
  )
}
