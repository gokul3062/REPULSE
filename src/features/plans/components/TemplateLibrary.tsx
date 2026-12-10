import { router } from 'expo-router'
import { useState } from 'react'
import { View } from 'react-native'
import Animated, { FadeInDown } from 'react-native-reanimated'
import { Button, EmptyState, ErrorText, Segmented, Skeleton } from '@/components/ui'
import { errorMessage } from '@/lib/errors'
import { space } from '@/theme'
import { useTemplateGroups } from '../hooks'
import type { TemplateKind } from '../types'
import { TemplateCard } from './TemplateCard'

/** Browse built-in plans, my templates and ones squadmates shared. Used by the templates screen and the plan screen’s Routines tab. */
export function TemplateLibrary({ initial = 'builtin' }: { initial?: TemplateKind }) {
  const groups = useTemplateGroups()
  const [tab, setTab] = useState<TemplateKind>(initial)
  const list = groups[tab]

  return (
    <View style={{ gap: space(3) }}>
      <Segmented
        options={[
          { value: 'builtin', label: 'Built-in' },
          { value: 'mine', label: `Mine${groups.mine.length ? ` · ${groups.mine.length}` : ''}` },
          { value: 'squad', label: `Squad${groups.squad.length ? ` · ${groups.squad.length}` : ''}` },
        ]}
        value={tab}
        onChange={setTab}
      />
      <Button variant="secondary" title="+ New template" onPress={() => router.push('/workout/templates/edit')} />
      <ErrorText error={groups.error ? errorMessage(groups.error) : null} />
      {groups.isLoading && [0, 1, 2].map((i) => <Skeleton key={i} height={72} />)}
      {!groups.isLoading && list.length === 0 && (
        <EmptyState
          title={tab === 'mine' ? 'No templates yet' : 'Nothing shared yet'}
          hint={tab === 'mine' ? 'Build your own or copy a built-in plan and make it yours.' : 'When squadmates share a template with your squad, it shows up here – copy it to make it yours.'}
        />
      )}
      {list.map((t, i) => (
        <Animated.View key={t.id} entering={FadeInDown.delay(Math.min(i, 8) * 30).springify()}>
          <TemplateCard template={t} mine={tab === 'mine'} onPress={() => router.push(`/workout/templates/${t.id}`)} />
        </Animated.View>
      ))}
    </View>
  )
}
