/**
 * Global typography polish for the web build:
 * - text-wrap: pretty → no one-word orphan lines in paragraphs
 * - font smoothing + tabular numbers render like native
 */
import { accentAlpha, colors } from '@/theme'

const CSS = `
div[dir="auto"], span { text-wrap: pretty; }
html, body { -webkit-font-smoothing: antialiased; -moz-osx-font-smoothing: grayscale; background: ${colors.bg}; }
input, textarea { caret-color: ${colors.accent}; }
::selection { background: ${accentAlpha(0.35)}; }
`

export function injectWebStyles() {
  if (typeof document === 'undefined' || document.getElementById('repulse-global')) return
  const el = document.createElement('style')
  el.id = 'repulse-global'
  el.textContent = CSS
  document.head.appendChild(el)
}
