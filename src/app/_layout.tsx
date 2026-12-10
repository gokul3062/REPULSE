import { DarkTheme, Stack, ThemeProvider } from 'expo-router'
import * as SplashScreen from 'expo-splash-screen'
import { StatusBar } from 'expo-status-bar'
import { useCallback, useEffect, useState } from 'react'
import { View } from 'react-native'
import { IntroSplash } from '@/components/motion/IntroSplash'
// Defines the background step-sync task at startup (native only; the web file is a stub).
import '@/features/steps/autoSteps'
import { NewAchievementToast } from '@/features/achievements'
import { useAuth } from '@/features/auth/AuthProvider'
import { AppProviders } from '@/providers/AppProviders'
import { useAppFonts } from '@/providers/fonts'
import { hydrateSession } from '@/features/workouts/session/store'
import { registerServiceWorker } from '@/providers/registerServiceWorker'
import { injectWebStyles } from '@/providers/webStyles'
import { colors } from '@/theme'

SplashScreen.preventAutoHideAsync()

/** The lightning intro plays once per app start (module scope survives navigation, not a cold start / reload). */
let introPlayed = false

const navTheme = {
  ...DarkTheme,
  colors: { ...DarkTheme.colors, background: colors.bg, card: colors.bgElevated, text: colors.text, border: colors.border, primary: colors.accent },
}

function RootNavigator() {
  const { session, loading } = useAuth()
  const fontsReady = useAppFonts()
  const ready = !loading && fontsReady
  const [intro, setIntro] = useState(!introPlayed)
  const endIntro = useCallback(() => {
    introPlayed = true
    setIntro(false)
  }, [])

  useEffect(() => {
    if (ready) SplashScreen.hideAsync()
  }, [ready])

  if (!ready) return null

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}>
        <Stack.Protected guard={!!session}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="(screens)" />
          <Stack.Screen name="onboarding" options={{ gestureEnabled: false }} />
        </Stack.Protected>
        <Stack.Protected guard={!session}>
          <Stack.Screen name="welcome" />
          <Stack.Screen name="login" />
          <Stack.Screen name="register" />
          <Stack.Screen name="forgot-password" />
        </Stack.Protected>
        {/* Always reachable: invitation links and the password-reset email landing. */}
        <Stack.Screen name="join/[code]" />
        <Stack.Screen name="reset-password" />
      </Stack>
      {/* New-badge toast overlays every signed-in screen (needs auth + react-query from AppProviders). */}
      {session && <NewAchievementToast />}
      {intro && <IntroSplash onDone={endIntro} />}
    </View>
  )
}

export default function RootLayout() {
  useEffect(registerServiceWorker, [])
  useEffect(injectWebStyles, [])
  useEffect(() => {
    hydrateSession() // restore an in-progress workout after reload / app restart
  }, [])
  return (
    <ThemeProvider value={navTheme}>
      <AppProviders>
        <StatusBar style="light" />
        <RootNavigator />
      </AppProviders>
    </ThemeProvider>
  )
}
