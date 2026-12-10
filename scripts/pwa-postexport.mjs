// Injects PWA / iOS "Add to Home Screen" tags into dist/index.html after `expo export -p web`.
import fs from 'node:fs'

const file = 'dist/index.html'
let html = fs.readFileSync(file, 'utf8')
const tags = `
    <link rel="manifest" href="/manifest.webmanifest" />
    <link rel="apple-touch-icon" href="/icons/apple-touch-icon.png" />
    <meta name="apple-mobile-web-app-capable" content="yes" />
    <meta name="mobile-web-app-capable" content="yes" />
    <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
    <meta name="apple-mobile-web-app-title" content="REPULSE" />
    <meta name="theme-color" content="#090B0D" />`
if (!html.includes('manifest.webmanifest')) {
  html = html.replace('</head>', `${tags}\n  </head>`)
  html = html.replace(/<meta name="viewport"[^>]*>/, '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />')
  fs.writeFileSync(file, html)
  console.log('PWA tags injected into', file)
}
