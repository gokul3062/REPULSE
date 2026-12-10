import type { ReactNode } from 'react'
import { View } from 'react-native'
import { Text } from '@/components/ui'
import { space } from '@/theme'
import { HallOfFame } from './HallOfFame'
import { Leaderboard } from './Leaderboard'

function Block({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <View style={{ gap: space(3) }}>
      <View style={{ gap: 2 }}>
        <Text variant="heading">{title}</Text>
        {hint ? <Text variant="caption" tone="muted" numberOfLines={2}>{hint}</Text> : null}
      </View>
      {children}
    </View>
  )
}

/** A squad's standings — the only place ranks live: full board (Effort | Totals) and its weekly hall of fame. */
export function SquadRanks({ squadId, squadName }: { squadId: string; squadName: string }) {
  return (
    <View style={{ gap: space(8) }}>
      <Block title="Leaderboard" hint="Effort compares you with your own normal; Totals is raw numbers.">
        <Leaderboard key={squadId} squadId={squadId} />
      </Block>
      <Block title="Hall of fame" hint={`Weekly champions in ${squadName}, last 8 weeks`}>
        <HallOfFame squadId={squadId} />
      </Block>
    </View>
  )
}
