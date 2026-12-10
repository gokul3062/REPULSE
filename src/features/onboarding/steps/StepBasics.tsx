import { useQuery } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { View } from 'react-native'
import { Input, Text } from '@/components/ui'
import { isUsernameAvailable } from '@/features/profile/api'
import { space } from '@/theme'
import { StepTitle } from '../components/StepTitle'
import type { DraftApi } from '../useOnboardingDraft'

export const USERNAME_RE = /^[a-z0-9_]{3,20}$/

function useDebounced<T>(value: T, ms = 400) {
  const [v, setV] = useState(value)
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms)
    return () => clearTimeout(t)
  }, [value, ms])
  return v
}

export function useUsernameCheck(username: string) {
  const debounced = useDebounced(username.trim().toLowerCase())
  return useQuery({
    queryKey: ['username-available', debounced],
    queryFn: () => isUsernameAvailable(debounced),
    enabled: USERNAME_RE.test(debounced),
  })
}

export function StepBasics({ draft, set }: DraftApi) {
  const check = useUsernameCheck(draft.username)
  const valid = USERNAME_RE.test(draft.username.trim().toLowerCase())
  const hint = !draft.username
    ? '3–20 characters: letters, numbers, underscore.'
    : !valid
      ? 'Use 3–20 lowercase letters, numbers or _'
      : check.isFetching
        ? 'Checking…'
        : check.isError
          ? 'Couldn’t check this username right now — tap to retry.'
        : check.data === false
          ? 'That username is taken.'
          : check.data
            ? `@${draft.username.toLowerCase()} is available ✓`
            : ''

  return (
    <View style={{ gap: space(4) }}>
      <StepTitle eyebrow="About you" title="What should your squad call you?" />
      <Input label="Full name" value={draft.displayName} onChangeText={(v) => set({ displayName: v })} autoCapitalize="words" />
      <View style={{ gap: space(1.5) }}>
        <Input label="Username" value={draft.username} onChangeText={(v) => set({ username: v.replace(/\s/g, '').toLowerCase() })} autoCapitalize="none" autoCorrect={false} placeholder="iron_alex" />
        <Text
          variant="caption"
          onPress={check.isError ? () => check.refetch() : undefined}
          tone={check.isError || check.data === false || (draft.username && !valid) ? 'danger' : check.data ? 'accent' : 'muted'}
        >
          {hint}
        </Text>
      </View>
      <Input label="Phone (optional)" value={draft.phone} onChangeText={(v) => set({ phone: v })} keyboardType="phone-pad" />
    </View>
  )
}
