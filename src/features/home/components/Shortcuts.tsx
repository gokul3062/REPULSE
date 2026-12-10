import Ionicons from '@expo/vector-icons/Ionicons'
import * as Haptics from 'expo-haptics'
import { type Href, router } from 'expo-router'
import { Platform, Pressable, ScrollView, View } from 'react-native'
import { Text } from '@/components/ui'
import { TEN_MINUTE_PRESET } from '@/features/challenges'
import { colors, space } from '@/theme'

const ITEMS: { label: string; icon: keyof typeof Ionicons.glyphMap; href: Href }[] = [
  { label: 'My plan', icon: 'calendar-outline', href: '/workout/plan' },
  { label: '10 min', icon: 'timer-outline', href: { pathname: '/workout/quick', params: TEN_MINUTE_PRESET } },
  { label: 'Library', icon: 'library-outline', href: '/exercises' },
  { label: 'Guided', icon: 'play-circle-outline', href: '/workout/guided' },
  { label: 'Templates', icon: 'albums-outline', href: '/workout/templates' },
  { label: 'Records', icon: 'trophy-outline', href: '/progress/records' },
  { label: 'Muscles', icon: 'body-outline', href: '/muscles' },
  { label: 'Badges', icon: 'ribbon-outline', href: '/achievements' },
]

/** One swipeable row of round shortcuts into the deeper modules — always one tap away, never in the way. */
export function Shortcuts() {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={{ marginHorizontal: -space(5) }}
      contentContainerStyle={{ paddingHorizontal: space(5), gap: space(4) }}
    >
      {ITEMS.map((it) => (
        <Pressable
          key={it.label}
          accessibilityRole="link"
          accessibilityLabel={it.label}
          onPress={() => {
            if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {})
            router.push(it.href)
          }}
          style={({ pressed }) => ({ alignItems: 'center', gap: space(1.5), width: 60, opacity: pressed ? 0.7 : 1 })}
        >
          <View style={{ width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border }}>
            <Ionicons name={it.icon} size={22} color={colors.accent} />
          </View>
          <Text variant="caption" tone="muted" numberOfLines={1} style={{ fontSize: 12 }}>{it.label}</Text>
        </Pressable>
      ))}
    </ScrollView>
  )
}
