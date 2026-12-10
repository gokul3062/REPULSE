import { View } from 'react-native'
import { Avatar, Text } from '@/components/ui'
import { space } from '@/theme'
import type { Reaction } from '../types'

/** "Who reacted": one row per person with the emojis they used. */
export function ReactorList({ reactions }: { reactions: Reaction[] }) {
  const people = new Map<string, { name: string; avatar: string | null; emojis: string[] }>()
  for (const r of reactions) {
    const p = people.get(r.user_id) ?? { name: r.display_name, avatar: r.avatar_url, emojis: [] }
    p.emojis.push(r.emoji)
    people.set(r.user_id, p)
  }
  if (!people.size) return <Text variant="caption" tone="faint">No reactions yet. Be the first to hype it up.</Text>

  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space(2) }}>
      {[...people.entries()].map(([id, p]) => (
        <View key={id} style={{ flexDirection: 'row', alignItems: 'center', gap: space(1.5), paddingRight: space(2) }}>
          <Avatar name={p.name} url={p.avatar} size={22} />
          <Text variant="caption" numberOfLines={1}>
            {p.name} <Text variant="caption">{p.emojis.join('')}</Text>
          </Text>
        </View>
      ))}
    </View>
  )
}
