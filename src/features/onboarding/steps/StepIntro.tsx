import { Ionicons } from '@expo/vector-icons'
import { View } from 'react-native'
import Animated, { FadeInDown } from 'react-native-reanimated'
import { Logo } from '@/components/layout/Logo'
import { Text } from '@/components/ui'
import { colors, radius, space } from '@/theme'

const POINTS: { icon: keyof typeof Ionicons.glyphMap; title: string; body: string }[] = [
  { icon: 'time-outline', title: 'About a minute', body: '8 short steps, most are a single tap.' },
  { icon: 'options-outline', title: 'Shapes your app', body: 'Goals, streak rest days and step target.' },
  { icon: 'lock-closed-outline', title: 'You stay in control', body: 'Change anything later in your profile.' },
]

export function StepIntro({ name }: { name: string }) {
  const first = name.split(' ')[0]
  return (
    <View style={{ gap: space(6) }}>
      <Animated.View entering={FadeInDown.springify()}>
        <Logo size={72} />
      </Animated.View>

      <Animated.View entering={FadeInDown.delay(80).springify()} style={{ gap: space(3) }}>
        <Text variant="label" tone="accent">Welcome to REPULSE</Text>
        <Text variant="display">
          {first ? `${first}, let’s set up` : 'Let’s set up'}
          <Text variant="display" tone="accent"> your training.</Text>
        </Text>
      </Animated.View>

      <View style={{ gap: space(2) }}>
        {POINTS.map((p, i) => (
          <Animated.View
            key={p.title}
            entering={FadeInDown.delay(180 + i * 70).springify()}
            style={{ flexDirection: 'row', alignItems: 'center', gap: space(3), padding: space(3), borderRadius: radius.md, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border }}
          >
            <View style={{ width: 36, height: 36, borderRadius: 10, backgroundColor: colors.accentDim, alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name={p.icon} size={18} color={colors.accent} />
            </View>
            <View style={{ flex: 1 }}>
              <Text variant="bodyStrong">{p.title}</Text>
              <Text variant="caption" tone="muted">{p.body}</Text>
            </View>
          </Animated.View>
        ))}
      </View>
    </View>
  )
}
