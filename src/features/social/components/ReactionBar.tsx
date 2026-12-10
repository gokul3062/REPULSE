import { Ionicons } from '@expo/vector-icons'
import { useState } from 'react'
import { Modal, Pressable, StyleSheet, View } from 'react-native'
import Animated, { ZoomIn } from 'react-native-reanimated'
import { Text } from '@/components/ui'
import { useMySquads } from '@/features/squads/hooks'
import { isKindReaction, KIND_REACTIONS } from '@/features/wellbeing'
import type { ReactionCount } from '@/features/workouts/types'
import { haptics } from '@/lib/haptics'
import { colors, radius, space } from '@/theme'
import { useToggleReaction } from '../hooks'
import { DEFAULT_REACTION, REACTION_EMOJIS } from '../types'

interface Props {
  checkinId: string
  reactions: ReactionCount[]
  mine: string[]
  /** Shows a comment bubble with this count on the right. */
  commentCount?: number
  onCommentPress?: () => void
}

/**
 * Reactions row: tap 🔥 to toggle it, long-press (or the smiley) for the picker 🔥 💪 👏 😤 🏆.
 * Other emojis people used show as pills you can tap to join in / take back.
 *
 * Kind-only squads: the database only accepts KIND_REACTIONS on a workout whose owner shares a kind-mode squad with
 * me. The bar doesn't know which squads the owner is in, so if any of my squads is kind-only the picker offers the
 * kind set and non-kind pills can only be taken back, never joined.
 */
export function ReactionBar({ checkinId, reactions, mine, commentCount, onCommentPress }: Props) {
  const toggle = useToggleReaction()
  const [pickerOpen, setPickerOpen] = useState(false)
  const { data: squads } = useMySquads()
  const kindOnly = squads?.some((s) => s.kind_mode) ?? false

  const countOf = (emoji: string) => reactions.find((r) => r.emoji === emoji)?.count ?? 0
  const set = (emoji: string, on: boolean) => {
    haptics.tap()
    toggle.mutate({ checkinId, emoji, on })
  }
  const flip = (emoji: string) => set(emoji, !mine.includes(emoji))
  const fireOn = mine.includes(DEFAULT_REACTION)
  const fireCount = countOf(DEFAULT_REACTION)
  const others = reactions.filter((r) => r.emoji !== DEFAULT_REACTION).slice(0, 4)

  return (
    <View style={styles.row}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={fireOn ? 'Remove fire reaction' : 'React with fire'}
        accessibilityHint="Long-press for more reactions"
        accessibilityState={{ selected: fireOn }}
        onPress={() => flip(DEFAULT_REACTION)}
        onLongPress={() => {
          haptics.tap()
          setPickerOpen(true)
        }}
        delayLongPress={300}
        hitSlop={6}
        style={[styles.pill, fireOn && styles.pillOn]}
      >
        <Text style={styles.emoji}>{DEFAULT_REACTION}</Text>
        {fireCount > 0 && <Text variant="captionStrong" tone={fireOn ? 'accent' : 'default'} style={styles.num}>{fireCount}</Text>}
      </Pressable>

      {others.map((r) => {
        const on = mine.includes(r.emoji)
        const locked = kindOnly && !on && !isKindReaction(r.emoji)
        return (
          <Pressable
            key={r.emoji}
            accessibilityRole="button"
            accessibilityLabel={`${r.emoji} ${r.count}`}
            accessibilityState={{ selected: on, disabled: locked }}
            disabled={locked}
            onPress={() => flip(r.emoji)}
            hitSlop={4}
            style={[styles.pill, on && styles.pillOn]}
          >
            <Text style={styles.emoji}>{r.emoji}</Text>
            <Text variant="captionStrong" tone={on ? 'accent' : 'default'} style={styles.num}>{r.count}</Text>
          </Pressable>
        )
      })}

      <Pressable accessibilityRole="button" accessibilityLabel="More reactions" onPress={() => setPickerOpen(true)} hitSlop={8} style={styles.add}>
        <Ionicons name="happy-outline" size={18} color={colors.muted} />
        <Ionicons name="add" size={11} color={colors.muted} style={{ marginLeft: -3, marginTop: -8 }} />
      </Pressable>

      {commentCount !== undefined && (
        <Pressable accessibilityRole="button" accessibilityLabel={`${commentCount} comments`} onPress={onCommentPress} hitSlop={8} style={styles.comments}>
          <Ionicons name="chatbubble-outline" size={17} color={colors.muted} />
          {commentCount > 0 && <Text variant="captionStrong" tone="muted" style={styles.num}>{commentCount}</Text>}
        </Pressable>
      )}

      <ReactionPicker
        visible={pickerOpen}
        emojis={kindOnly ? KIND_REACTIONS : REACTION_EMOJIS}
        mine={mine}
        onClose={() => setPickerOpen(false)}
        onPick={(emoji) => {
          setPickerOpen(false)
          flip(emoji)
        }}
      />
    </View>
  )
}

function ReactionPicker({
  visible,
  emojis,
  mine,
  onClose,
  onPick,
}: {
  visible: boolean
  emojis: readonly string[]
  mine: string[]
  onClose: () => void
  onPick: (emoji: string) => void
}) {
  // More than one row's worth (kind-only set) wraps into a rounded grid of five per row.
  const wraps = emojis.length > PICKER_PER_ROW
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable accessibilityLabel="Close reactions" style={styles.backdrop} onPress={onClose}>
        <Animated.View entering={ZoomIn.springify().damping(16)} style={[styles.picker, wraps && styles.pickerGrid]}>
          {emojis.map((emoji) => {
            const on = mine.includes(emoji)
            return (
              <Pressable
                key={emoji}
                accessibilityRole="button"
                accessibilityLabel={on ? `Remove ${emoji}` : `React ${emoji}`}
                accessibilityState={{ selected: on }}
                onPress={() => onPick(emoji)}
                style={({ pressed }) => [styles.pick, wraps && styles.pickSmall, on && styles.pickOn, pressed && { transform: [{ scale: 1.2 }] }]}
              >
                <Text style={{ fontSize: 30, lineHeight: 38 }}>{emoji}</Text>
              </Pressable>
            )
          })}
        </Animated.View>
      </Pressable>
    </Modal>
  )
}

const PICK_SIZE = 52
/** Grid cells are a touch smaller so five per row still fit a 320 px screen inside the backdrop padding. */
const GRID_PICK_SIZE = 48
const PICKER_PER_ROW = 5

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: space(2) },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space(1),
    minHeight: 32,
    paddingHorizontal: space(2.5),
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface2,
  },
  pillOn: { borderColor: colors.accent, backgroundColor: colors.accentDim },
  emoji: { fontSize: 16, lineHeight: 20 },
  num: { fontVariant: ['tabular-nums'] },
  add: { flexDirection: 'row', alignItems: 'center', minHeight: 32, paddingHorizontal: space(1.5) },
  comments: { flexDirection: 'row', alignItems: 'center', gap: space(1), marginLeft: 'auto', minHeight: 32, paddingHorizontal: space(1) },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', alignItems: 'center', justifyContent: 'center', padding: space(6) },
  picker: {
    flexDirection: 'row',
    gap: space(1),
    padding: space(2),
    borderRadius: radius.pill,
    backgroundColor: colors.surface2,
    borderWidth: 1,
    borderColor: colors.border,
  },
  pickerGrid: {
    flexWrap: 'wrap',
    justifyContent: 'center',
    maxWidth: PICKER_PER_ROW * GRID_PICK_SIZE + (PICKER_PER_ROW - 1) * space(1) + 2 * space(2),
    borderRadius: radius.xl,
  },
  pick: { width: PICK_SIZE, height: PICK_SIZE, borderRadius: PICK_SIZE / 2, alignItems: 'center', justifyContent: 'center' },
  pickSmall: { width: GRID_PICK_SIZE, height: GRID_PICK_SIZE, borderRadius: GRID_PICK_SIZE / 2 },
  pickOn: { backgroundColor: colors.accentDim },
})
