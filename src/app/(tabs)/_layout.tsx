import { Ionicons } from '@expo/vector-icons'
import { Redirect, router } from 'expo-router'
import { Tabs } from 'expo-router/js-tabs'
import { useEffect } from 'react'
import { Platform, useWindowDimensions, View, type ColorValue } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Spinner } from '@/components/ui'
import { useProfile } from '@/features/profile/hooks'
import { pendingInvite } from '@/lib/pendingInvite'
import { colors, fonts } from '@/theme'

type IconName = keyof typeof Ionicons.glyphMap

function icon(name: IconName, active: IconName) {
  return function TabIcon({ color, focused }: { color: ColorValue; focused: boolean }) {
    return <Ionicons name={focused ? active : name} size={24} color={color as string} />
  }
}

/** Desktop web (≥ 1024px) gets a left sidebar; phones/tablets get the bottom bar with a raised check-in button. */
export default function TabsLayout() {
  const { data: profile, isLoading } = useProfile()
  const { width } = useWindowDimensions()
  const insets = useSafeAreaInsets()
  const sidebar = Platform.OS === 'web' && width >= 1024

  // Resume an invitation opened while signed out.
  useEffect(() => {
    pendingInvite.get().then((code) => code && router.push(`/join/${code}`))
  }, [])

  if (isLoading) return <Spinner />
  if (profile && !profile.onboarded_at) return <Redirect href="/onboarding" />

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarPosition: sidebar ? 'left' : 'bottom',
        tabBarVariant: sidebar ? 'material' : 'uikit',
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.faint,
        tabBarStyle: sidebar
          ? { backgroundColor: colors.bgElevated, borderRightColor: colors.border, width: 220, paddingTop: 24 }
          : { backgroundColor: colors.bgElevated, borderTopColor: colors.border, height: 60 + insets.bottom, paddingTop: 6, paddingBottom: Math.max(insets.bottom, 6) },
        tabBarLabelStyle: { fontSize: sidebar ? 14 : 11, fontFamily: fonts.semibold },
        tabBarItemStyle: sidebar ? { justifyContent: 'flex-start', paddingHorizontal: 12 } : undefined,
        sceneStyle: { backgroundColor: colors.bg },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Home', tabBarIcon: icon('home-outline', 'home') }} />
      <Tabs.Screen name="squads" options={{ title: sidebar ? 'My Squads' : 'Squad', tabBarIcon: icon('people-outline', 'people') }} />
      <Tabs.Screen
        name="workout"
        options={{
          title: 'Workout',
          tabBarLabel: sidebar ? 'Workout' : () => null,
          // Prominent central check-in action on phones (spec §6).
          tabBarIcon: sidebar
            ? icon('camera-outline', 'camera')
            : () => (
                <View style={{ width: 52, height: 52, borderRadius: 26, marginTop: -14, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center', borderWidth: 4, borderColor: colors.bgElevated }}>
                  <Ionicons name="camera" size={24} color={colors.accentText} />
                </View>
              ),
        }}
      />
      <Tabs.Screen name="ranks" options={{ title: sidebar ? 'Leaderboard' : 'Ranks', tabBarIcon: icon('trophy-outline', 'trophy') }} />
      <Tabs.Screen name="profile" options={{ title: sidebar ? 'My Profile' : 'Profile', tabBarIcon: icon('person-outline', 'person') }} />
    </Tabs>
  )
}
