import { Ionicons } from '@expo/vector-icons'
import { LinearGradient } from 'expo-linear-gradient'
import type { BottomTabBarProps } from 'expo-router/js-tabs'
import { Pressable, StyleSheet, View } from 'react-native'
import Animated, { useAnimatedStyle, withSpring } from 'react-native-reanimated'
import { Text } from '@/components/ui'
import { haptics } from '@/lib/haptics'
import { colors, fonts, space } from '@/theme'

type IconName = keyof typeof Ionicons.glyphMap

const ICONS: Record<string, [IconName, IconName]> = {
  index: ['home-outline', 'home'],
  squads: ['people-outline', 'people'],
  ranks: ['trophy-outline', 'trophy'],
  profile: ['person-outline', 'person'],
}

/** Height of the tappable row (icon + label), excluding the home-indicator inset. */
const ROW = 60

/** Phone tab bar: fixed row that respects the home indicator, active pill, raised workout button. */
export function TabBar({ state, descriptors, emitter, navigateToTab, insets }: BottomTabBarProps) {
  const bottom = Math.max(insets.bottom, space(2))

  return (
    <View style={[styles.bar, { paddingBottom: bottom }]}>
      {state.routes.map((route, index) => {
        const focused = state.index === index
        const { options } = descriptors[route.key]
        const label = typeof options.title === 'string' ? options.title : route.name

        const onPress = () => {
          const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true })
          if (!focused && !event.defaultPrevented) {
            haptics.tap()
            navigateToTab(route.key)
          }
        }

        if (route.name === 'workout') {
          return (
            <View key={route.key} style={styles.item}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Workout"
                accessibilityState={{ selected: focused }}
                onPress={onPress}
                style={({ pressed }) => [styles.fabWrap, pressed && { transform: [{ scale: 0.94 }] }]}
              >
                <LinearGradient colors={[colors.accent2, colors.accent]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.fab}>
                  <Ionicons name={focused ? 'flash' : 'add'} size={28} color={colors.accentText} />
                </LinearGradient>
              </Pressable>
            </View>
          )
        }

        const [off, on] = ICONS[route.name] ?? ['ellipse-outline', 'ellipse']
        return (
          <Pressable key={route.key} accessibilityRole="tab" accessibilityLabel={label} accessibilityState={{ selected: focused }} onPress={onPress} style={styles.item}>
            <Indicator active={focused} />
            <Ionicons name={focused ? on : off} size={22} color={focused ? colors.accent : colors.faint} />
            <Text numberOfLines={1} style={[styles.label, { color: focused ? colors.text : colors.faint }]}>
              {label}
            </Text>
          </Pressable>
        )
      })}
    </View>
  )
}

function Indicator({ active }: { active: boolean }) {
  const style = useAnimatedStyle(() => ({ width: withSpring(active ? 20 : 0, { damping: 18 }), opacity: withSpring(active ? 1 : 0) }))
  return <Animated.View style={[styles.indicator, style]} />
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    backgroundColor: colors.bgElevated,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  item: { flex: 1, height: ROW, alignItems: 'center', justifyContent: 'center', gap: 3, overflow: 'visible' },
  label: { fontFamily: fonts.semibold, fontSize: 11, lineHeight: 14, includeFontPadding: false },
  indicator: { position: 'absolute', top: 0, height: 3, borderBottomLeftRadius: 3, borderBottomRightRadius: 3, backgroundColor: colors.accent },
  fabWrap: {
    marginTop: -space(6),
    borderRadius: 32,
    padding: 4,
    backgroundColor: colors.bg,
    shadowColor: colors.accent,
    shadowOpacity: 0.35,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 4 },
    elevation: 8,
  },
  fab: { width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center' },
})
