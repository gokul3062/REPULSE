/**
 * Automatic step tracking – web stub. The real implementation is autoSteps.native.ts (iPhone Motion & Fitness /
 * Android Health Connect + a background sync task). On the web steps stay manual.
 */
export const AUTO_STEPS_SUPPORTED = false
export const AUTO_STEPS_SOURCE_LABEL = ''

export async function isAutoStepsEnabled(): Promise<boolean> {
  return false
}

export async function enableAutoSteps(): Promise<{ ok: boolean; reason?: string }> {
  return { ok: false, reason: 'Automatic steps work in the phone app.' }
}

export async function disableAutoSteps(): Promise<void> {}

/** Reads today's steps from the phone and saves them (only when the person opted in). Returns the steps saved. */
export async function syncStepsNow(): Promise<number | null> {
  return null
}
