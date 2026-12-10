import { Ionicons } from '@expo/vector-icons'
import { router } from 'expo-router'
import type { ReactNode } from 'react'
import { Pressable, View } from 'react-native'
import { Text } from '@/components/ui'
import { colors, space } from '@/theme'

/** Back chevron + eyebrow/title row used across the plan screens. */
export function BackHeader({ title, eyebrow, action }: { title: string; eyebrow?: string; action?: ReactNode }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(3) }}>
      <Pressable accessibilityLabel="Back" onPress={() => (router.canGoBack() ? router.back() : router.replace('/workout'))} hitSlop={10}>
        <Ionicons name="chevron-back" size={26} color={colors.text} />
      </Pressable>
      <View style={{ flex: 1 }}>
        {eyebrow && <Text variant="label" tone="accent" numberOfLines={1}>{eyebrow}</Text>}
        <Text variant="title" numberOfLines={2}>{title}</Text>
      </View>
      {action}
    </View>
  )
}
