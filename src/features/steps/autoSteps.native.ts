import AsyncStorage from '@react-native-async-storage/async-storage'
import * as BackgroundTask from 'expo-background-task'
import { Pedometer } from 'expo-sensors'
import * as TaskManager from 'expo-task-manager'
import { Platform } from 'react-native'
import { aggregateRecord, getSdkStatus, initialize, requestPermission, SdkAvailabilityStatus } from 'react-native-health-connect'
import { localDate } from '@/lib/dates'
import { supabase } from '@/lib/supabase'

/**
 * Automatic step tracking (opt-in only).
 * - iPhone: the phone counts steps all day (Motion & Fitness); we read today's total with Pedometer.getStepCountAsync.
 * - Android: today's total from Health Connect (fed by the phone / Google Fit / Samsung Health / wearables).
 * A background task (expo-background-task, ≥ 30 min, OS-scheduled) syncs it to REPULSE; we also sync on app open.
 * We only ever read the step count – nothing is written to the phone's health data.
 */
export const AUTO_STEPS_SUPPORTED = true
export const AUTO_STEPS_SOURCE_LABEL = Platform.OS === 'ios' ? 'Motion & Fitness' : 'Health Connect'

const CONSENT_KEY = 'repulse:auto-steps'
const TASK = 'repulse-step-sync'

const midnight = () => {
  const d = new Date()
  d.setHours(0, 0, 0, 0)
  return d
}

async function readToday(): Promise<number> {
  const start = midnight()
  const end = new Date()
  if (Platform.OS === 'ios') {
    const r = await Pedometer.getStepCountAsync(start, end)
    return r.steps
  }
  await initialize()
  const r = await aggregateRecord({ recordType: 'Steps', timeRangeFilter: { operator: 'between', startTime: start.toISOString(), endTime: end.toISOString() } })
  return r.COUNT_TOTAL ?? 0
}

export async function isAutoStepsEnabled() {
  return (await AsyncStorage.getItem(CONSENT_KEY)) === '1'
}

/** Read + save today's steps. Never lowers a bigger number already logged today (e.g. a manual entry). */
export async function syncStepsNow(): Promise<number | null> {
  if (!(await isAutoStepsEnabled())) return null
  const { data } = await supabase.auth.getSession()
  const userId = data.session?.user.id
  if (!userId) return null
  const steps = Math.min(200_000, Math.max(0, Math.round(await readToday())))
  const day = localDate()
  const { data: existing } = await supabase.from('step_logs').select('steps').eq('user_id', userId).eq('log_date', day).maybeSingle()
  if (existing && existing.steps >= steps) return existing.steps
  const { error } = await supabase
    .from('step_logs')
    .upsert({ user_id: userId, log_date: day, steps, source: Platform.OS === 'ios' ? 'healthkit' : 'health_connect', updated_at: new Date().toISOString() })
  if (error) throw error
  return steps
}

// Background worker – must be defined at module scope so the OS can wake it without the UI.
TaskManager.defineTask(TASK, async () => {
  try {
    await syncStepsNow()
    return BackgroundTask.BackgroundTaskResult.Success
  } catch {
    return BackgroundTask.BackgroundTaskResult.Failed
  }
})

/** Ask the OS for permission (only now – after the person tapped "turn on"), store consent, schedule the background sync. */
export async function enableAutoSteps(): Promise<{ ok: boolean; reason?: string }> {
  if (Platform.OS === 'ios') {
    if (!(await Pedometer.isAvailableAsync())) return { ok: false, reason: 'Step counting isn’t available on this device.' }
    const p = await Pedometer.requestPermissionsAsync()
    if (!p.granted) return { ok: false, reason: 'Motion & Fitness access was not allowed. You can turn it on in Settings › Privacy.' }
  } else {
    const status = await getSdkStatus()
    if (status !== SdkAvailabilityStatus.SDK_AVAILABLE) return { ok: false, reason: 'Install or update Health Connect from the Play Store, then try again.' }
    await initialize()
    const granted = await requestPermission([
      { accessType: 'read', recordType: 'Steps' },
      { accessType: 'read', recordType: 'BackgroundAccessPermission' },
    ])
    if (!granted.some((g) => g.recordType === 'Steps')) return { ok: false, reason: 'Steps access was not allowed in Health Connect.' }
  }
  await AsyncStorage.setItem(CONSENT_KEY, '1')
  if ((await BackgroundTask.getStatusAsync()) === BackgroundTask.BackgroundTaskStatus.Available && !(await TaskManager.isTaskRegisteredAsync(TASK))) {
    await BackgroundTask.registerTaskAsync(TASK, { minimumInterval: 30 })
  }
  await syncStepsNow().catch(() => null)
  return { ok: true }
}

/** Withdraw consent: stop the background sync. (Already-synced days stay; the OS permission can be revoked in Settings.) */
export async function disableAutoSteps() {
  await AsyncStorage.removeItem(CONSENT_KEY)
  if (await TaskManager.isTaskRegisteredAsync(TASK)) await BackgroundTask.unregisterTaskAsync(TASK)
}
