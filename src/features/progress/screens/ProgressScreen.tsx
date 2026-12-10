import { useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { View } from 'react-native'
import { PageHeader } from '@/components/layout/PageHeader'
import { Screen } from '@/components/layout/Screen'
import { ErrorText, Segmented } from '@/components/ui'
import { errorMessage } from '@/lib/errors'
import { space } from '@/theme'
import { BackButton, CardSkeleton } from '../components/bits'
import { BodyTab } from '../components/BodyTab'
import { EffortTab } from '../components/EffortTab'
import { LiftsTab } from '../components/LiftsTab'
import { OverviewTab } from '../components/OverviewTab'
import { useMyActivity } from '../hooks'
import type { ProgressTab } from '../types'
import { useToday } from '../useToday'

const TABS: { value: ProgressTab; label: string }[] = [
  { value: 'overview', label: 'Overview' },
  { value: 'body', label: 'Body' },
  { value: 'lifts', label: 'Lifts' },
  { value: 'effort', label: 'Effort' },
]

const isTab = (v: unknown): v is ProgressTab => TABS.some((t) => t.value === v)

/** /progress?tab=overview|body|lifts|effort */
export function ProgressScreen() {
  const params = useLocalSearchParams<{ tab?: string }>()
  const [tab, setTab] = useState<ProgressTab>(isTab(params.tab) ? params.tab : 'overview')
  const today = useToday()
  const { data: rows = [], isLoading, error } = useMyActivity()

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: space(3) }}>
        <View style={{ paddingTop: space(4) }}>
          <BackButton />
        </View>
        <View style={{ flex: 1 }}>
          <PageHeader eyebrow="Progress" title="Your insights" subtitle="Every rep, step and streak, in one place." />
        </View>
      </View>
      <Segmented value={tab} onChange={setTab} options={TABS} />
      <ErrorText error={error ? errorMessage(error) : null} />
      {tab === 'overview' &&
        (isLoading ? (
          <View style={{ gap: space(4) }}>
            <CardSkeleton height={90} />
            <CardSkeleton height={200} />
            <CardSkeleton height={240} />
          </View>
        ) : (
          <OverviewTab rows={rows} today={today} />
        ))}
      {tab === 'body' && <BodyTab today={today} />}
      {tab === 'lifts' && <LiftsTab />}
      {tab === 'effort' && <EffortTab rows={rows} today={today} />}
    </Screen>
  )
}
