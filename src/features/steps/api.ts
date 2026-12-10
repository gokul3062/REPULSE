import { supabase } from '@/lib/supabase'
import type { StepLog } from './types'

export async function getStepLog(userId: string, date: string): Promise<StepLog | null> {
  const { data, error } = await supabase.from('step_logs').select('*').eq('user_id', userId).eq('log_date', date).maybeSingle()
  if (error) throw error
  return data as StepLog | null
}

export async function saveManualSteps(userId: string, date: string, steps: number) {
  const { error } = await supabase.from('step_logs').upsert({ user_id: userId, log_date: date, steps, source: 'manual', updated_at: new Date().toISOString() })
  if (error) throw error
}

/** Creates/rotates the personal token for the iPhone Shortcut. Returned once. */
export async function createSyncToken(): Promise<string> {
  const { data, error } = await supabase.rpc('create_sync_token')
  if (error) throw error
  return data as string
}
