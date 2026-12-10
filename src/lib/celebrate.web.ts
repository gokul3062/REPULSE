import confetti from 'canvas-confetti'
import { gradients } from '@/theme'

export function celebrate() {
  confetti({ particleCount: 90, spread: 70, origin: { y: 0.7 }, colors: [...gradients.confetti] })
}

export const STREAK_MILESTONES = [3, 7, 14, 30, 100]
