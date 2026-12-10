import type { ReactNode } from 'react'
import { View } from 'react-native'
import Animated, { FadeInDown } from 'react-native-reanimated'
import { Logo } from '@/components/layout/Logo'
import { Screen } from '@/components/layout/Screen'
import { Text } from '@/components/ui'
import { space } from '@/theme'

/** Shared frame for sign-in / register / password screens. */
export function AuthLayout({ title, subtitle, children }: { title: string; subtitle?: string; children: ReactNode }) {
  return (
    <Screen>
      <View style={{ flex: 1, justifyContent: 'center', gap: space(8), paddingTop: space(8), maxWidth: 440, width: '100%', alignSelf: 'center' }}>
        <Animated.View entering={FadeInDown.duration(450)} style={{ alignItems: 'center', gap: space(3) }}>
          <Logo size={84} />
          <Text variant="title" style={{ textAlign: 'center' }}>{title}</Text>
          {subtitle && <Text tone="muted" style={{ textAlign: 'center' }}>{subtitle}</Text>}
        </Animated.View>
        <Animated.View entering={FadeInDown.delay(100).duration(450)} style={{ gap: space(4) }}>
          {children}
        </Animated.View>
      </View>
    </Screen>
  )
}
