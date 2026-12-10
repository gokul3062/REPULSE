import { Ionicons } from '@expo/vector-icons'
import { router, useLocalSearchParams } from 'expo-router'
import { useCallback, useDeferredValue, useMemo, useState } from 'react'
import { FlatList, Platform, Pressable, useWindowDimensions, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { Button, EmptyState, ErrorText, Input, Skeleton, Text } from '@/components/ui'
import { useAuth } from '@/features/auth/AuthProvider'
import { isMuscle, MUSCLE_LABELS } from '@/features/muscles/data'
import { errorMessage } from '@/lib/errors'
import { colors, hueAlpha, hues, MAX_WIDTH, radius, space } from '@/theme'
import { BodyBrowse } from '../components/BodyBrowse'
import { BodyPartChips } from '../components/BodyPartChips'
import { ExerciseGridCard } from '../components/ExerciseGridCard'
import { FilterSheet } from '../components/FilterSheet'
import { activeFacets, filterExercises, searchIndex } from '../filter'
import { useExerciseLibrary } from '../hooks'
import { BODY_PARTS, EMPTY_FILTER, type ExerciseFilter, type LibraryExercise } from '../types'

const PAD = space(5)
const GAP = space(3)

function initialFilter(params: { muscle?: string; part?: string; q?: string }): ExerciseFilter {
  return {
    ...EMPTY_FILTER,
    query: typeof params.q === 'string' ? params.q : '',
    muscle: isMuscle(params.muscle) ? params.muscle : null,
    part: BODY_PARTS.some((b) => b.value === params.part) ? (params.part as ExerciseFilter['part']) : null,
  }
}

function GridSkeleton({ width }: { width: number }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: GAP, paddingHorizontal: PAD }}>
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <View key={i} style={{ width, gap: space(2), padding: space(2), borderRadius: radius.lg, backgroundColor: colors.surface }}>
          <Skeleton height={((width - space(4)) * 3) / 4} r={radius.md} />
          <Skeleton width="80%" height={14} />
          <Skeleton width="50%" height={12} />
        </View>
      ))}
    </View>
  )
}

/** /exercises — the exercise library: search, one row of body-part chips, a filter sheet and a 2-column picture grid. */
export function ExerciseLibraryScreen() {
  const params = useLocalSearchParams<{ muscle?: string; part?: string; q?: string; view?: string }>()
  const { user } = useAuth()
  const { width } = useWindowDimensions()
  const { data, isLoading, error, refetch, isRefetching } = useExerciseLibrary()
  const [filter, setFilter] = useState<ExerciseFilter>(() => initialFilter(params))
  const [sheet, setSheet] = useState(false)
  const [view, setView] = useState<'grid' | 'body'>(params.view === 'body' && !params.muscle ? 'body' : 'grid')
  const deferred = useDeferredValue(filter)

  const list = useMemo(() => data ?? [], [data])
  const index = useMemo(() => searchIndex(list), [list])
  const results = useMemo(() => filterExercises(list, deferred, index, user?.id), [list, deferred, index, user?.id])
  const hasMine = useMemo(() => !!user && list.some((e) => e.created_by === user.id), [list, user])
  const facets = activeFacets(filter)

  const column = Math.floor((Math.min(width, MAX_WIDTH) - PAD * 2 - GAP) / 2)
  const patch = (p: Partial<ExerciseFilter>) => setFilter((f) => ({ ...f, ...p }))
  const open = useCallback((e: LibraryExercise) => router.push(`/exercises/${e.id}`), [])
  const renderItem = useCallback(({ item }: { item: LibraryExercise }) => <View style={{ width: column }}><ExerciseGridCard item={item} onPress={open} /></View>, [column, open])

  const summary = view === 'body' ? 'Browse by muscle' : filter.muscle ? `${MUSCLE_LABELS[filter.muscle]} · ${results.length}` : `${results.length} exercises`

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={{ width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center', paddingHorizontal: PAD, paddingTop: space(3), paddingBottom: space(4), gap: space(4) }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(3) }}>
          <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace('/workout'))} hitSlop={12} accessibilityRole="button" accessibilityLabel="Back">
            <Ionicons name="chevron-back" size={26} color={colors.text} />
          </Pressable>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text variant="title" numberOfLines={1}>Library</Text>
            {!!data && <Text variant="caption" tone="muted" numberOfLines={1}>{summary}</Text>}
          </View>
          <View accessibilityRole="tablist" style={{ flexDirection: 'row', padding: 3, borderRadius: radius.pill, backgroundColor: colors.surface }}>
            {(['grid', 'body'] as const).map((v) => (
              <Pressable
                key={v}
                accessibilityRole="tab"
                accessibilityState={{ selected: view === v }}
                accessibilityLabel={v === 'grid' ? 'Grid view' : 'Browse by muscle'}
                onPress={() => setView(v)}
                style={{ width: 38, height: 32, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: view === v ? colors.accent : 'transparent' }}
              >
                <Ionicons name={v === 'grid' ? 'grid-outline' : 'body-outline'} size={17} color={view === v ? colors.accentText : colors.muted} />
              </Pressable>
            ))}
          </View>
          <Pressable
            onPress={() => router.push('/exercises/new')}
            accessibilityRole="button"
            accessibilityLabel="Create your own exercise"
            hitSlop={6}
            style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: space(1), paddingHorizontal: space(3), height: 38, borderRadius: radius.pill, backgroundColor: pressed ? colors.surface2 : colors.surface })}
          >
            <Ionicons name="add" size={18} color={colors.accent} />
            <Text variant="captionStrong">Create</Text>
          </Pressable>
        </View>

        {view === 'grid' && (<>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(2) }}>
          <View style={{ flex: 1 }}>
            <Input
              placeholder="Search exercises"
              value={filter.query}
              onChangeText={(query) => patch({ query })}
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="search"
              accessibilityLabel="Search exercises"
            />
          </View>
          <Pressable
            onPress={() => setSheet(true)}
            accessibilityRole="button"
            accessibilityLabel={facets ? `Filters, ${facets} active` : 'Filters'}
            style={({ pressed }) => ({ width: 52, height: 52, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', backgroundColor: facets ? colors.accentDim : pressed ? colors.surface2 : colors.surface })}
          >
            <Ionicons name="options-outline" size={22} color={facets ? colors.accent : colors.text} />
            {facets > 0 && (
              <View style={{ position: 'absolute', top: 6, right: 6, minWidth: 16, height: 16, borderRadius: 8, paddingHorizontal: 3, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' }}>
                <Text variant="label" tone="onAccent" style={{ fontSize: 10, lineHeight: 12, letterSpacing: 0 }}>{facets}</Text>
              </View>
            )}
          </Pressable>
        </View>

        <BodyPartChips value={filter.part} onChange={(part) => patch({ part })} showMine={hasMine} bleed={PAD} />
        {filter.muscle && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Remove ${MUSCLE_LABELS[filter.muscle]} filter`}
            onPress={() => patch({ muscle: null })}
            style={{ alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: space(1.5), paddingLeft: space(3), paddingRight: space(2), height: 32, borderRadius: radius.pill, backgroundColor: hueAlpha(hues.training, 0.16) }}
          >
            <Ionicons name="body" size={14} color={hues.training} />
            <Text variant="captionStrong" style={{ color: hues.training }}>{MUSCLE_LABELS[filter.muscle]}</Text>
            <Ionicons name="close" size={14} color={hues.training} />
          </Pressable>
        )}
        </>)}
      </View>

      {view === 'body' && !isLoading && !error ? (
        <BodyBrowse
          list={list}
          onPick={(muscle) => {
            setFilter({ ...EMPTY_FILTER, muscle })
            setView('grid')
          }}
        />
      ) : isLoading ? (
        <GridSkeleton width={column} />
      ) : error ? (
        <View style={{ paddingHorizontal: PAD, gap: space(3), width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center' }}>
          <ErrorText error={errorMessage(error)} />
          <Button variant="secondary" title="Try again" onPress={() => refetch()} />
        </View>
      ) : (
        <FlatList
          data={results}
          keyExtractor={(e) => e.id}
          numColumns={2}
          renderItem={renderItem}
          style={{ flex: 1, width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center' }}
          columnWrapperStyle={{ gap: GAP }}
          ItemSeparatorComponent={Separator}
          contentContainerStyle={{ paddingHorizontal: PAD, paddingBottom: space(28) }}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          initialNumToRender={8}
          maxToRenderPerBatch={8}
          windowSize={7}
          removeClippedSubviews={Platform.OS !== 'web'}
          onRefresh={refetch}
          refreshing={isRefetching}
          ListEmptyComponent={
            <View style={{ gap: space(4), paddingTop: space(6) }}>
              <EmptyState title="Nothing matches" hint="Try another word or clear the filters — or add it as your own exercise." />
              <View style={{ gap: space(2) }}>
                {filter.query.trim().length > 1 && (
                  <Button title={`Create "${filter.query.trim()}"`} onPress={() => router.push({ pathname: '/exercises/new', params: { name: filter.query.trim() } })} />
                )}
                <Button variant="ghost" title="Clear filters" onPress={() => setFilter(EMPTY_FILTER)} />
              </View>
            </View>
          }
        />
      )}

      <FilterSheet visible={sheet} filter={filter} count={results.length} onChange={patch} onClose={() => setSheet(false)} />
    </SafeAreaView>
  )
}

function Separator() {
  return <View style={{ height: GAP }} />
}
