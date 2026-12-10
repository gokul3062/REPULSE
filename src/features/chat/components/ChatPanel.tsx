import { Ionicons } from '@expo/vector-icons'
import { useRef, useState } from 'react'
import { FlatList, Pressable, StyleSheet, TextInput, View } from 'react-native'
import Animated, { FadeInUp } from 'react-native-reanimated'
import { EmptyState, Spinner, Text } from '@/components/ui'
import { useAuth } from '@/features/auth/AuthProvider'
import { timeAgo } from '@/lib/dates'
import { colors, radius, space } from '@/theme'
import { useMessages, useSendMessage } from '../hooks'

export function ChatPanel({ squadId }: { squadId: string }) {
  const { user } = useAuth()
  const { data: messages, isLoading } = useMessages(squadId)
  const send = useSendMessage(squadId)
  const [text, setText] = useState('')
  const list = useRef<FlatList>(null)

  function submit() {
    const body = text.trim()
    if (!body) return
    setText('')
    send.mutate(body)
  }

  return (
    <View style={styles.wrap}>
      {isLoading && <Spinner />}
      <FlatList
        ref={list}
        data={messages ?? []}
        keyExtractor={(m) => m.id}
        onContentSizeChange={() => list.current?.scrollToEnd({ animated: true })}
        contentContainerStyle={{ gap: space(2), padding: space(3) }}
        ListEmptyComponent={isLoading ? undefined : <EmptyState title="No messages yet" hint="Say hi to your squad 👋" />}
        renderItem={({ item }) => {
          const mine = item.user_id === user?.id
          return (
            <Animated.View entering={FadeInUp.duration(200)} style={{ alignItems: mine ? 'flex-end' : 'flex-start' }}>
              {!mine && <Text variant="caption" tone="muted" style={{ marginBottom: 2 }}>{item.display_name}</Text>}
              <View style={[styles.bubble, mine ? styles.mine : styles.theirs]}>
                <Text tone={mine ? 'onAccent' : 'default'}>{item.body}</Text>
              </View>
              <Text variant="caption" tone="faint" style={{ fontSize: 10, marginTop: 2 }}>{timeAgo(item.created_at)}</Text>
            </Animated.View>
          )
        }}
      />
      <View style={styles.composer}>
        <TextInput
          value={text}
          onChangeText={setText}
          onSubmitEditing={submit}
          placeholder="Message your squad"
          placeholderTextColor={colors.faint}
          maxLength={2000}
          style={styles.input}
        />
        <Pressable accessibilityLabel="Send" onPress={submit} style={[styles.send, !text.trim() && { opacity: 0.4 }]}>
          <Ionicons name="arrow-up" size={20} color={colors.accentText} />
        </Pressable>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  wrap: { flex: 1, minHeight: 420, backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: 'transparent', overflow: 'hidden' },
  bubble: { maxWidth: '80%', paddingHorizontal: space(3.5), paddingVertical: space(2.5), borderRadius: radius.lg },
  mine: { backgroundColor: colors.accent, borderBottomRightRadius: 6 },
  theirs: { backgroundColor: colors.surface2, borderBottomLeftRadius: 6 },
  composer: { flexDirection: 'row', gap: space(2), padding: space(2), borderTopWidth: 1, borderColor: colors.border, alignItems: 'center' },
  input: { flex: 1, minHeight: 44, borderRadius: radius.pill, backgroundColor: colors.surface2, paddingHorizontal: space(4), color: colors.text, fontSize: 16 },
  send: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
})
