import { Ionicons } from '@expo/vector-icons'
import { router } from 'expo-router'
import type { ReactNode } from 'react'
import { Pressable, View } from 'react-native'
import { PageHeader } from '@/components/layout/PageHeader'
import { Screen } from '@/components/layout/Screen'
import { Text } from '@/components/ui'
import { colors, space } from '@/theme'
import { BlockedList } from '../components/BlockedList'
import { BreakCard } from '../components/BreakCard'
import { HideRankToggle, PrivacyToggles } from '../components/PrivacyToggles'

function Section({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <View style={{ gap: space(2) }}>
      <View style={{ gap: space(0.5) }}>
        <Text variant="label" tone="muted">{title}</Text>
        {hint ? <Text variant="caption" tone="faint">{hint}</Text> : null}
      </View>
      {children}
    </View>
  )
}

/** /settings/privacy – wellbeing & privacy hub: breaks, rank visibility, data privacy, blocked & muted people. */
export function PrivacySettingsScreen() {
  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: space(3) }}>
        <Pressable accessibilityLabel="Back" hitSlop={10} style={{ paddingTop: space(4) }} onPress={() => (router.canGoBack() ? router.back() : router.navigate('/profile'))}>
          <Ionicons name="chevron-back" size={26} color={colors.text} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <PageHeader eyebrow="Settings" title="Privacy & wellbeing" subtitle="Your squad is your audience. You decide what they see." />
        </View>
      </View>

      <Section title="Take a break">
        <BreakCard />
      </Section>

      <Section title="Rankings">
        <HideRankToggle />
      </Section>

      <Section title="Data privacy" hint="Choose what your squadmates can see. Outside your squads, nobody sees any of it.">
        <PrivacyToggles />
      </Section>

      <Section title="Blocked & muted people">
        <BlockedList />
      </Section>
    </Screen>
  )
}
