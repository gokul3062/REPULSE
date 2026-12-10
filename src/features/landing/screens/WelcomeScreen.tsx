import { Ionicons } from '@expo/vector-icons'
import { router } from 'expo-router'
import { useWindowDimensions, View } from 'react-native'
import Animated, { FadeInDown } from 'react-native-reanimated'
import { Logo } from '@/components/layout/Logo'
import { Screen } from '@/components/layout/Screen'
import { Button, Card, Text } from '@/components/ui'
import { colors, space } from '@/theme'

type IconName = keyof typeof Ionicons.glyphMap

const FEATURES: { icon: IconName; title: string; body: string }[] = [
  { icon: 'people', title: 'Private squads', body: 'Invite-only crews. Only your squad sees your check-ins, steps and chat.' },
  { icon: 'camera', title: 'Live check-ins', body: 'Snap a live photo at the gym. Self-reported, but your squad is watching.' },
  { icon: 'flame', title: 'Streaks that stick', body: 'Personal and squad streaks keep everyone showing up.' },
  { icon: 'trophy', title: 'Friendly competition', body: 'Step and workout leaderboards, weekly challenges, a podium for the top three.' },
]

/** Public landing page (§12.1). */
export function WelcomeScreen() {
  const { width } = useWindowDimensions()
  const wide = width >= 720

  return (
    <Screen>
      <Animated.View entering={FadeInDown.duration(500)} style={{ alignItems: 'center', gap: space(4), paddingTop: space(10) }}>
        <Logo size={wide ? 140 : 112} />
        <Text variant="label" tone="accent" style={{ letterSpacing: 4 }}>MOVE. CONNECT. CONQUER.</Text>
        <Text variant="display" style={{ textAlign: 'center', fontSize: wide ? 52 : 38, lineHeight: wide ? 58 : 44 }}>
          Don’t just work out.{'\n'}
          <Text variant="display" tone="accent" style={{ fontSize: wide ? 52 : 38 }}>Show up for your squad.</Text>
        </Text>
        <Text tone="muted" style={{ textAlign: 'center', maxWidth: 460 }}>
          REPULSE is a private fitness network for you and your crew – check-ins, streaks, steps and a little healthy rivalry.
        </Text>
        <View style={{ flexDirection: wide ? 'row' : 'column', gap: space(3), width: '100%', maxWidth: 460, marginTop: space(2) }}>
          <Button style={{ flex: 1 }} title="Join with an invitation" onPress={() => router.push('/register')} />
          <Button style={{ flex: 1 }} variant="secondary" title="Sign in" onPress={() => router.push('/login')} />
        </View>
      </Animated.View>

      <View style={{ flexDirection: wide ? 'row' : 'column', flexWrap: 'wrap', gap: space(3), marginTop: space(10) }}>
        {FEATURES.map((f, i) => (
          <Animated.View key={f.title} entering={FadeInDown.delay(200 + i * 80)} style={{ flexBasis: wide ? '48%' : 'auto', flexGrow: 1 }}>
            <Card style={{ gap: space(2), height: '100%' }}>
              <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: colors.accentDim, alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name={f.icon} size={20} color={colors.accent} />
              </View>
              <Text variant="heading">{f.title}</Text>
              <Text variant="caption" tone="muted">{f.body}</Text>
            </Card>
          </Animated.View>
        ))}
      </View>
      <Text variant="caption" tone="faint" style={{ textAlign: 'center', marginTop: space(8) }}>Invite-only · Private by default · No ads</Text>
    </Screen>
  )
}
