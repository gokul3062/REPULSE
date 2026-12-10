import { useEffect, useId } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '@/features/auth/AuthProvider'
import { supabase } from '@/lib/supabase'
import { listMessages, sendMessage } from './api'

const key = (squadId: string) => ['messages', squadId] as const

export function useMessages(squadId: string) {
  const qc = useQueryClient()
  const channelId = useId() // unique topic per mount – see useUnreadNudges
  useEffect(() => {
    const channel = supabase
      .channel(`messages:${squadId}:${channelId}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages', filter: `squad_id=eq.${squadId}` }, () =>
        qc.invalidateQueries({ queryKey: key(squadId) }),
      )
      .subscribe()
    return () => {
      supabase.removeChannel(channel)
    }
  }, [squadId, qc, channelId])
  return useQuery({ queryKey: key(squadId), queryFn: () => listMessages(squadId), enabled: !!squadId })
}

export function useSendMessage(squadId: string) {
  const { user } = useAuth()
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: string) => sendMessage(squadId, user!.id, body),
    onSuccess: () => qc.invalidateQueries({ queryKey: key(squadId) }),
  })
}
