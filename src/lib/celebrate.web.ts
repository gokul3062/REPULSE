import confetti from 'canvas-confetti'

export function celebrate() {
  confetti({ particleCount: 90, spread: 70, origin: { y: 0.7 }, colors: ['#B7F34A', '#D4FF72', '#FFFFFF'] })
}

export const STREAK_MILESTONES = [3, 7, 14, 30, 100]
