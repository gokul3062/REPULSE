import { View } from 'react-native'
import Animated, { FadeInDown } from 'react-native-reanimated'
import { Logo } from '@/components/layout/Logo'
import { Text } from '@/components/ui'
import { space } from '@/theme'

export function StepIntro({ name }: { name: string }) {
  return (
    <View style={{ alignItems: 'center', gap: space(4), paddingTop: space(10) }}>
      <Animated.View entering={FadeInDown.springify()}>
        <Logo size={120} />
      </Animated.View>
      <Text variant="label" tone="accent" style={{ letterSpacing: 4 }}>WELCOME TO REPULSE</Text>
      <Text variant="display" style={{ textAlign: 'center' }}>Let’s build{'\n'}your profile{name ? `, ${name.split(' ')[0]}` : ''}.</Text>
      <Text tone="muted" style={{ textAlign: 'center', maxWidth: 340 }}>
        A few quick questions so your squad, goals and streaks fit how you actually train. Takes about a minute.
      </Text>
    </View>
  )
}
