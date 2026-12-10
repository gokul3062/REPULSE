import Ionicons from '@expo/vector-icons/Ionicons'
import { type Href, router } from 'expo-router'
import { Pressable, View } from 'react-native'
import { Text } from '@/components/ui'
import { colors, radius, space } from '@/theme'

const LINKS: { label: string; hint: string; icon: keyof typeof Ionicons.glyphMap; href: Href }[] = [
  { label: 'Muscle map', hint: 'Recovery', icon: 'body-outline', href: '/muscles' },
  { label: 'Records', hint: 'Your PRs', icon: 'trophy-outline', href: '/progress/records' },
  { label: 'Badges', hint: 'Challenges', icon: 'ribbon-outline', href: '/achievements' },
]

/** Three doors into the deeper progress pages, right under the header. */
export function HubLinks() {
  return (
    <View style={{ flexDirection: 'row', gap: space(2.5) }}>
      {LINKS.map((l) => (
        <Pressable
          key={l.label}
          accessibilityRole="link"
          accessibilityLabel={`${l.label}: ${l.hint}`}
          onPress={() => router.push(l.href)}
          style={({ pressed }) => ({
            flex: 1,
            minWidth: 0,
            gap: space(2),
            padding: space(3),
            borderRadius: radius.lg,
            backgroundColor: pressed ? colors.surface2 : colors.surface,
            borderWidth: 1,
            borderColor: colors.border,
          })}
        >
          <Ionicons name={l.icon} size={20} color={colors.accent} />
          <View>
            <Text variant="captionStrong" numberOfLines={1}>{l.label}</Text>
            <Text variant="caption" tone="muted" numberOfLines={1} style={{ fontSize: 12 }}>{l.hint}</Text>
          </View>
        </Pressable>
      ))}
    </View>
  )
}
