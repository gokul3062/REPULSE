import { supabase } from '@/lib/supabase'
import { webUrl } from '@/lib/webUrl'

export async function signInWithPassword(email: string, password: string) {
  const { error } = await supabase.auth.signInWithPassword({ email, password })
  if (error) throw error
}

/** Registration. `inviteToken` is required for everyone except the very first (founder) account. */
export async function signUp(input: { email: string; password: string; displayName: string; inviteToken?: string }) {
  const { data, error } = await supabase.auth.signUp({
    email: input.email,
    password: input.password,
    options: {
      data: { display_name: input.displayName, invite_token: input.inviteToken ?? null },
      emailRedirectTo: webUrl() || undefined,
    },
  })
  if (error) {
    // The DB trigger rejects sign-ups without a valid invite; Supabase reports it generically.
    if (/database error/i.test(error.message)) throw new Error('Registration was rejected. Your invitation may have expired, been revoked or used up.')
    throw error
  }
  return { needsEmailConfirmation: !data.session }
}

export async function resendConfirmation(email: string) {
  const { error } = await supabase.auth.resend({ type: 'signup', email })
  if (error) throw error
}

export async function sendPasswordReset(email: string) {
  const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${webUrl()}/reset-password` })
  if (error) throw error
}

export async function updatePassword(password: string) {
  const { error } = await supabase.auth.updateUser({ password })
  if (error) throw error
}

export async function isPlatformBootstrapped(): Promise<boolean> {
  const { data, error } = await supabase.rpc('platform_bootstrapped')
  if (error) throw error
  return data as boolean
}
