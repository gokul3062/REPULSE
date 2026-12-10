import { useLocalSearchParams } from 'expo-router'
import { View } from 'react-native'
import { PageHeader } from '@/components/layout/PageHeader'
import { Screen } from '@/components/layout/Screen'
import { useAuth } from '@/features/auth/AuthProvider'
import { space } from '@/theme'
import { LiftsTab } from '../components/LiftsTab'
import { BackButton } from '../components/bits'

/** /progress/records[?user=<id>&name=<display name>] – my personal records, or a squadmate's (RLS-checked in the RPC). */
export function RecordsScreen() {
  const { user } = useAuth()
  const { user: userParam, name } = useLocalSearchParams<{ user?: string; name?: string }>()
  const other = !!userParam && userParam !== user?.id
  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: space(3) }}>
        <View style={{ paddingTop: space(4) }}>
          <BackButton />
        </View>
        <View style={{ flex: 1 }}>
          <PageHeader eyebrow="Personal records" title={other ? `${name ?? 'Squadmate'}’s bests` : 'Your bests'} subtitle="Heaviest lift, estimated 1RM and best set, per exercise." />
        </View>
      </View>
      <LiftsTab userId={other ? userParam : undefined} />
    </Screen>
  )
}
