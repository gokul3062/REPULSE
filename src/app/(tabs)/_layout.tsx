import { Ionicons } from '@expo/vector-icons'
import { Redirect, router } from 'expo-router'
import { Tabs } from 'expo-router/js-tabs'
import { useEffect } from 'react'
import { Platform, useWindowDimensions, type ColorValue } from 'react-native'
import { TabBar } from '@/components/navigation/TabBar'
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

/** Desktop web (≥ 1024px) gets the left sidebar; phones/tablets get the custom bottom TabBar. */
export default function TabsLayout() {
  const { data: profile, isLoading } = useProfile()
  const { width } = useWindowDimensions()
  const sidebar = Platform.OS === 'web' && width >= 1024

  // Resume an invitation opened while signed out.
  useEffect(() => {
    pendingInvite.get().then((code) => code && router.push(`/join/${code}`))
  }, [])

  if (isLoading) return <Spinner />
  if (profile && !profile.onboarded_at) return <Redirect href="/onboarding" />

  return (
    <Tabs
      tabBar={sidebar ? undefined : (props) => <TabBar {...props} />}
      screenOptions={{
        headerShown: false,
        tabBarPosition: sidebar ? 'left' : 'bottom',
        tabBarVariant: sidebar ? 'material' : 'uikit',
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.faint,
        tabBarStyle: sidebar ? { backgroundColor: colors.bgElevated, borderRightColor: colors.border, width: 220, paddingTop: 24 } : undefined,
        tabBarLabelStyle: { fontSize: 14, fontFamily: fonts.semibold },
        tabBarItemStyle: sidebar ? { justifyContent: 'flex-start', paddingHorizontal: 12 } : undefined,
        sceneStyle: { backgroundColor: colors.bg },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Home', tabBarIcon: icon('home-outline', 'home') }} />
      <Tabs.Screen name="squads" options={{ title: sidebar ? 'My Squads' : 'Squad', tabBarIcon: icon('people-outline', 'people') }} />
      <Tabs.Screen name="workout" options={{ title: 'Workout', tabBarIcon: icon('barbell-outline', 'barbell') }} />
      <Tabs.Screen name="ranks" options={{ title: sidebar ? 'Leaderboard' : 'Ranks', tabBarIcon: icon('trophy-outline', 'trophy') }} />
      <Tabs.Screen name="profile" options={{ title: sidebar ? 'My Profile' : 'Profile', tabBarIcon: icon('person-outline', 'person') }} />
    </Tabs>
  )
}
