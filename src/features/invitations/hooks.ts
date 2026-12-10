import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { checkInvitation, createInvitation, listInvitations, redeemInvitation, revokeInvitation } from './api'

const keys = {
  check: (token: string) => ['invitation-check', token] as const,
  list: (squadId: string) => ['invitations', squadId] as const,
}

export const useInvitationCheck = (token: string) =>
  useQuery({ queryKey: keys.check(token), queryFn: () => checkInvitation(token), enabled: token.length > 0, retry: false })

export const useInvitations = (squadId: string) => useQuery({ queryKey: keys.list(squadId), queryFn: () => listInvitations(squadId), enabled: !!squadId })

export function useCreateInvitation(squadId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ expiresInDays, maxUses }: { expiresInDays: number | null; maxUses: number | null }) => createInvitation(squadId, expiresInDays, maxUses),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.list(squadId) }),
  })
}

export function useRevokeInvitation(squadId: string) {
  const qc = useQueryClient()
  return useMutation({ mutationFn: revokeInvitation, onSuccess: () => qc.invalidateQueries({ queryKey: keys.list(squadId) }) })
}

export function useRedeemInvitation() {
  const qc = useQueryClient()
  return useMutation({ mutationFn: redeemInvitation, onSuccess: () => qc.invalidateQueries({ queryKey: ['squads'] }) })
}
