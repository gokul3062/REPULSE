import { Stack } from 'expo-router'
import { colors } from '@/theme'

export default function SquadsLayout() {
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }} />
}
