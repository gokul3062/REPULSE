import { Ionicons } from '@expo/vector-icons'
import { useCallback, useDeferredValue, useMemo, useState } from 'react'
import { FlatList, Modal, Platform, Pressable, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { Button, Input, Skeleton, Text } from '@/components/ui'
import { useAuth } from '@/features/auth/AuthProvider'
import {
  activeFacets,
  BodyPartChips,
  EMPTY_FILTER,
  equipmentLabel,
  ExerciseThumb,
  FilterSheet,
  filterExercises,
  LEVEL_LABELS,
  searchIndex,
  useCreateExercise,
  useExerciseLibrary,
  type ExerciseFilter,
  type LibraryExercise,
} from '@/features/exercises'
import { colors, MAX_WIDTH, radius, space } from '@/theme'
import { ExerciseInfoSheet, InfoButton } from './ExerciseInfoSheet'
import type { Exercise } from '../types'

const PAD = space(5)
const ROW = 72
const GAP = space(2)

/** Library row: thumbnail, name + caption, level badge; ⓘ sits beside the row (never inside it — no nested buttons on web). */
function Row({ item, onPick, onInfo }: { item: LibraryExercise; onPick: (e: LibraryExercise) => void; onInfo: (id: string) => void }) {
  const badge = item.created_by ? 'Custom' : item.level ? LEVEL_LABELS[item.level] : null
  return (
    <View style={{ height: ROW, flexDirection: 'row', alignItems: 'center', gap: space(2), paddingRight: space(3), borderRadius: radius.lg, backgroundColor: colors.surface }}>
      <Pressable
        onPress={() => onPick(item)}
        accessibilityRole="button"
        accessibilityLabel={`Add ${item.name}`}
        style={({ pressed }) => ({ flex: 1, minWidth: 0, height: '100%', flexDirection: 'row', alignItems: 'center', gap: space(3), paddingLeft: space(3), borderRadius: radius.lg, opacity: pressed ? 0.7 : 1 })}
      >
        <ExerciseThumb ex={item} size={48} r={radius.sm} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text variant="bodyStrong" numberOfLines={1}>{item.name}</Text>
          <Text variant="caption" tone="muted" numberOfLines={1}>{equipmentLabel(item.equipment)}</Text>
        </View>
        {badge && (
          <View style={{ paddingHorizontal: space(2), paddingVertical: 2, borderRadius: radius.pill, backgroundColor: item.created_by ? colors.accentDim : colors.surface2 }}>
            <Text variant="caption" tone={item.created_by ? 'accent' : 'muted'} style={{ fontSize: 11 }}>{badge}</Text>
          </View>
        )}
      </Pressable>
      <InfoButton label={item.name} onPress={() => onInfo(item.id)} />
    </View>
  )
}

/** Searchable exercise library (same chips, filters and pictures as /exercises) with quick custom exercises. */
export function ExercisePicker({ visible, onClose, onPick }: { visible: boolean; onClose: () => void; onPick: (e: Exercise) => void }) {
  const { user } = useAuth()
  const { data, isLoading } = useExerciseLibrary()
  const create = useCreateExercise()
  const [filter, setFilter] = useState<ExerciseFilter>(EMPTY_FILTER)
  const [sheet, setSheet] = useState(false)
  const [infoId, setInfoId] = useState<string | null>(null)
  const deferred = useDeferredValue(filter)

  const all = useMemo(() => data ?? [], [data])
  const index = useMemo(() => searchIndex(all), [all])
  const list = useMemo(() => filterExercises(all, deferred, index, user?.id), [all, deferred, index, user?.id])
  const hasMine = useMemo(() => !!user && all.some((e) => e.created_by === user.id), [all, user])
  const patch = (p: Partial<ExerciseFilter>) => setFilter((f) => ({ ...f, ...p }))
  const facets = activeFacets(filter)
  const query = filter.query.trim()

  const renderItem = useCallback(({ item }: { item: LibraryExercise }) => <Row item={item} onPick={onPick} onInfo={setInfoId} />, [onPick])

  async function addCustom() {
    const group = filter.part && filter.part !== 'mine' ? filter.part : 'full_body'
    const ex = await create.mutateAsync({ name: query, muscleGroup: group, equipment: 'none', tracking: group === 'cardio' ? 'duration' : 'weight_reps', primary: [], secondary: [] })
    onPick(ex)
  }

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose} presentationStyle="pageSheet">
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
        <View style={{ width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center', paddingHorizontal: PAD, paddingTop: space(4), paddingBottom: space(4), gap: space(4) }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Text variant="title">Add exercise</Text>
            <Pressable onPress={onClose} hitSlop={10} accessibilityLabel="Close" accessibilityRole="button">
              <Ionicons name="close" size={26} color={colors.text} />
            </Pressable>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(2) }}>
            <View style={{ flex: 1 }}>
              <Input placeholder="Search exercises" value={filter.query} onChangeText={(q) => patch({ query: q })} autoCapitalize="none" autoCorrect={false} />
            </View>
            <Pressable
              onPress={() => setSheet(true)}
              accessibilityRole="button"
              accessibilityLabel={facets ? `Filters, ${facets} active` : 'Filters'}
              style={({ pressed }) => ({ width: 52, height: 52, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', backgroundColor: facets ? colors.accentDim : pressed ? colors.surface2 : colors.surface })}
            >
              <Ionicons name="options-outline" size={22} color={facets ? colors.accent : colors.text} />
            </Pressable>
          </View>
          <BodyPartChips value={filter.part} onChange={(part) => patch({ part })} showMine={hasMine} bleed={PAD} />
        </View>

        {isLoading ? (
          <View style={{ width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center', paddingHorizontal: PAD, gap: GAP }}>
            {[0, 1, 2, 3, 4].map((i) => <Skeleton key={i} height={ROW} r={radius.lg} />)}
          </View>
        ) : (
          <FlatList
            data={list}
            keyExtractor={(e) => e.id}
            renderItem={renderItem}
            getItemLayout={(_, i) => ({ length: ROW + GAP, offset: (ROW + GAP) * i, index: i })}
            ItemSeparatorComponent={Separator}
            style={{ flex: 1, width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center' }}
            contentContainerStyle={{ paddingHorizontal: PAD, paddingBottom: space(10) }}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            initialNumToRender={10}
            windowSize={9}
            removeClippedSubviews={Platform.OS !== 'web'}
            ListEmptyComponent={
              <View style={{ gap: space(3), paddingTop: space(6), alignItems: 'stretch' }}>
                <Text tone="muted" style={{ textAlign: 'center' }}>No exercise matches.</Text>
                {query.length > 1 && <Button variant="secondary" title={`Create "${query}"`} loading={create.isPending} onPress={addCustom} />}
              </View>
            }
          />
        )}
      </SafeAreaView>
      <FilterSheet visible={sheet} filter={filter} count={list.length} onChange={patch} onClose={() => setSheet(false)} />
      <ExerciseInfoSheet exerciseId={infoId} onClose={() => setInfoId(null)} fullPage={false} />
    </Modal>
  )
}

function Separator() {
  return <View style={{ height: GAP }} />
}
