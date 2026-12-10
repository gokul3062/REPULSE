import { Stack } from 'expo-router'
import { colors } from '@/theme'

/** Signed-in full-screen pages outside the tab bar (progress, achievements, notifications, settings, admin…). */
export default function ScreensLayout() {
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg }, animation: 'slide_from_right' }} />
}
