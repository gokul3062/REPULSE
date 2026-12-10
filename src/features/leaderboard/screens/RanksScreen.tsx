import { useState } from 'react'
import { PageHeader } from '@/components/layout/PageHeader'
import { Screen } from '@/components/layout/Screen'
import { EmptyState, Segmented, Spinner } from '@/components/ui'
import { useMySquads } from '@/features/squads/hooks'
import { Leaderboard } from '../components/Leaderboard'

export function RanksScreen() {
  const { data: squads, isLoading } = useMySquads()
  const [selected, setSelected] = useState<string | null>(null)
  const squadId = selected ?? squads?.[0]?.id

  return (
    <Screen>
      <PageHeader eyebrow="Leaderboard" title="Ranks" subtitle="Who showed up this week?" />
      {isLoading && <Spinner />}
      {squads?.length === 0 && <EmptyState title="Join a squad to see rankings" />}
      {squads && squads.length > 1 && squadId && (
        <Segmented value={squadId} onChange={setSelected} options={squads.map((s) => ({ value: s.id, label: s.name }))} />
      )}
      {squadId && <Leaderboard squadId={squadId} />}
    </Screen>
  )
}
