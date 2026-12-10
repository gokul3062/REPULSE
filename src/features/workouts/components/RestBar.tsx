import { Ionicons } from '@expo/vector-icons'
import { useEffect } from 'react'
import { Pressable, View } from 'react-native'
import Animated, { SlideInDown, SlideOutDown } from 'react-native-reanimated'
import { ProgressRing } from '@/components/motion/SuccessRing'
import { Text } from '@/components/ui'
import { haptics } from '@/lib/haptics'
import { useNow } from '@/lib/useNow'
import { colors, fonts, MAX_WIDTH, radius, space } from '@/theme'
import { formatDuration } from '../calories'
import { session } from '../session/store'

/** Height reserved under the scroll content so the last set is never hidden behind the bar. */
export const REST_BAR_SPACE = 176

/**
 * Sticky rest bar: countdown inside a thick progress ring (violet, turning warm amber for the last 10 s),
 * −15s / +15s, pause / resume and Skip.
 * Anchored to the bottom of the session screen, which sits above the tab bar.
 */
export function RestBar({ endsAt, pausedMs, totalSec }: { endsAt: number | null; pausedMs: number | null; totalSec: number }) {
  const now = useNow()
  const paused = pausedMs != null
  const leftMs = paused ? pausedMs : Math.max(0, (endsAt ?? now) - now)
  const left = Math.ceil(leftMs / 1000)
  const progress = Math.max(0, Math.min(1, leftMs / 1000 / Math.max(1, totalSec)))
  const ringColor = paused ? colors.muted : left <= 10 ? colors.warning : colors.accent

  useEffect(() => {
    if (paused || left > 0) return
    haptics.success()
    session.skipRest()
  }, [left, paused])

  return (
    <View pointerEvents="box-none" style={{ position: 'absolute', left: 0, right: 0, bottom: space(3), alignItems: 'center', paddingHorizontal: space(3) }}>
      <Animated.View
        entering={SlideInDown.springify().damping(18)}
        exiting={SlideOutDown}
        style={{ width: '100%', maxWidth: MAX_WIDTH, borderRadius: radius.lg, backgroundColor: colors.bgElevated, borderWidth: 1, borderColor: paused ? 'transparent' : colors.accentBorder, overflow: 'hidden', shadowColor: colors.shadow, shadowOpacity: 0.4, shadowRadius: 16, shadowOffset: { width: 0, height: 6 }, elevation: 12 }}
      >
        <View style={{ padding: space(3), gap: space(2.5) }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(2.5) }}>
            <ProgressRing value={progress} size={68} stroke={6} color={ringColor}>
              <Text accessibilityRole="timer" accessibilityLabel={`${left} seconds of rest left`} style={{ fontFamily: fonts.display, fontSize: 24, lineHeight: 26, color: colors.text, fontVariant: ['tabular-nums'] }}>
                {formatDuration(left)}
              </Text>
            </ProgressRing>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text variant="label" tone={paused ? 'muted' : 'accent'} numberOfLines={1}>{paused ? 'Paused' : 'Rest'}</Text>
              <Text variant="caption" tone="muted" numberOfLines={1}>{paused ? 'Tap play to resume' : 'Breathe. Next set soon'}</Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={paused ? 'Resume rest' : 'Pause rest'}
              onPress={() => {
                haptics.tap()
                if (paused) session.resumeRest()
                else session.pauseRest()
              }}
              style={({ pressed }) => ({ width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: pressed ? colors.surface3 : colors.surface2 })}
            >
              <Ionicons name={paused ? 'play' : 'pause'} size={20} color={colors.text} />
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Skip rest"
              onPress={() => {
                haptics.tap()
                session.skipRest()
              }}
              style={({ pressed }) => ({ height: 48, paddingHorizontal: space(4), borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: pressed ? colors.accent2 : colors.accent })}
            >
              <Text variant="bodyStrong" tone="onAccent">Skip</Text>
            </Pressable>
          </View>
          <View style={{ flexDirection: 'row', gap: space(2) }}>
            <Adjust label="−15s" a11y="Remove 15 seconds" onPress={() => session.adjustRest(-15)} />
            <Adjust label="+15s" a11y="Add 15 seconds" onPress={() => session.adjustRest(15)} />
          </View>
        </View>
      </Animated.View>
    </View>
  )
}

function Adjust({ label, a11y, onPress }: { label: string; a11y: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={a11y}
      onPress={() => {
        haptics.tap()
        onPress()
      }}
      style={({ pressed }) => ({ flex: 1, height: 40, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: pressed ? colors.surface3 : colors.surface2 })}
    >
      <Text variant="bodyStrong">{label}</Text>
    </Pressable>
  )
}
