import { haptics } from './haptics'

/** Native: success haptic. (Web build uses confetti – see celebrate.web.ts.) */
export function celebrate() {
  haptics.success()
}

export const STREAK_MILESTONES = [3, 7, 14, 30, 100]
