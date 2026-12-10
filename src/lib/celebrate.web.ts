import confetti from 'canvas-confetti'

export function celebrate() {
  confetti({ particleCount: 90, spread: 70, origin: { y: 0.7 }, colors: ['#A3D64F', '#BCE37A', '#FFFFFF'] })
}

export const STREAK_MILESTONES = [3, 7, 14, 30, 100]
