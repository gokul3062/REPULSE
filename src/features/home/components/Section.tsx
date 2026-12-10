import Ionicons from '@expo/vector-icons/Ionicons'
import type { ReactNode } from 'react'
import { Pressable, View } from 'react-native'
import { Text } from '@/components/ui'
import { colors, space } from '@/theme'
import { Reveal } from './Reveal'

/**
 * A titled Home section: quiet header (title + optional "See all"), then its cards with a tight inner gap.
 * Sections themselves sit far apart so the page reads as a few calm blocks, not one long stack.
 */
export function Section({ title, caption, action, onAction, index = 0, children }: { title?: string; caption?: string; action?: string; onAction?: () => void; index?: number; children: ReactNode }) {
  return (
    <Reveal index={index}>
      <View style={{ gap: space(3) }}>
        {title ? (
          <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: space(3) }}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text variant="heading" numberOfLines={1}>{title}</Text>
              {caption ? <Text variant="caption" tone="muted" numberOfLines={1}>{caption}</Text> : null}
            </View>
            {action && onAction ? (
              <Pressable accessibilityRole="link" accessibilityLabel={`${title}: ${action}`} onPress={onAction} hitSlop={8} style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}>
                <Text variant="captionStrong" tone="accent">{action}</Text>
                <Ionicons name="chevron-forward" size={14} color={colors.accent} />
              </Pressable>
            ) : null}
          </View>
        ) : null}
        {children}
      </View>
    </Reveal>
  )
}
