#!/usr/bin/env node
// UI regression check (no dependencies): drives headless Chrome over CDP against the LOCAL dev server.
// For every screen, at phone widths 375 and 320, it:
//   • records page crashes and console errors
//   • flags content spilling past the right edge (ignores intentional horizontal scrollers)
//   • compares screenshots with the last approved baseline (pixel diff in the browser's canvas)
//
//   npm run test:ui                 → check against the baseline (creates it on first run)
//   npm run test:ui -- --approve    → accept the current screens as the new baseline
//
// Needs: `npx expo start --web --port 8082` against local Supabase, `npm run seed:demo` done once.
// Output: .ui-check/<run>/*.png and report.json  (gitignored). Exit code 1 on errors/overflow.
import { spawn } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const BASE = process.env.UI_BASE_URL ?? 'http://localhost:8082'
if (!/^http:\/\/(localhost|127\.0\.0\.1):/.test(BASE)) throw new Error('ui-check only runs against a local dev server')
const APPROVE = process.argv.includes('--approve')
const OUT = join(ROOT, '.ui-check')
const RUN = join(OUT, 'latest')
const BASELINE = join(OUT, 'baseline')
const CHROME = process.env.CHROME_PATH ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const WIDTHS = [375, 320]
const DIFF_WARN = 0.04 // >4% of pixels changed → flagged for review

const { email, password } = JSON.parse(readFileSync(join(ROOT, '.test-accounts.local.json'), 'utf8')).accounts.Coach
const squadId = process.env.UI_SQUAD_ID // optional: also check one squad's detail screen

const ROUTES = [
  '/', '/squads', '/progress', '/profile', '/achievements', '/settings/privacy',
  '/workout', '/workout/plan', '/workout/templates', '/workout/guided', '/workout/quick',
  '/progress?tab=body', '/progress/records', '/muscles',
  ...(squadId ? [`/squads/${squadId}`, `/squads/${squadId}?tab=ranks`] : []),
]
const PUBLIC_ROUTES = ['/login', '/register', '/forgot-password']
// UI_EVAL='js' — run this in each page after load (e.g. open a sheet) before the screenshots.
// UI_ONLY=/,/progress — check just these signed-in routes (quick look while iterating; skips public routes).
const ONLY = process.env.UI_ONLY?.split(',').map((r) => r.trim()).filter(Boolean)

rmSync(RUN, { recursive: true, force: true })
rmSync(join(OUT, 'chrome-profile'), { recursive: true, force: true }) // fresh browser: start signed out
mkdirSync(RUN, { recursive: true })
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

const PORT = 9400 + Math.floor(Math.random() * 400)
const chrome = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${join(OUT, 'chrome-profile')}`, '--no-first-run', '--no-default-browser-check', 'about:blank'], { stdio: 'ignore' })
process.on('exit', () => chrome.kill())

let wsUrl
for (let i = 0; i < 60 && !wsUrl; i++) {
  await sleep(250)
  try { wsUrl = (await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json()).find((t) => t.type === 'page')?.webSocketDebuggerUrl } catch {}
}
if (!wsUrl) throw new Error('Chrome did not start')
const ws = new WebSocket(wsUrl)
await new Promise((r) => ws.addEventListener('open', r))
let id = 0
const pending = new Map()
let errors = []
ws.addEventListener('message', (e) => {
  const m = JSON.parse(e.data)
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id) }
  if (m.method === 'Runtime.exceptionThrown') errors.push('EXCEPTION ' + (m.params.exceptionDetails?.exception?.description?.split('\n')[0] ?? m.params.exceptionDetails?.text))
  if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push(m.params.args.map((a) => a.value ?? a.description ?? '').join(' ').slice(0, 240))
})
const send = (method, params = {}) => new Promise((r) => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })) })
const evaluate = async (expression) => (await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })).result?.result?.value

await send('Runtime.enable')
await send('Page.enable')

async function setWidth(w) {
  await send('Emulation.setDeviceMetricsOverride', { width: w, height: 844, deviceScaleFactor: 1, mobile: true })
  await send('Emulation.setTouchEmulationEnabled', { enabled: true })
}
async function go(path, wait = 4000) {
  await send('Page.navigate', { url: BASE + path })
  await sleep(wait)
}
async function shot(file) {
  const r = await send('Page.captureScreenshot', { format: 'png' })
  writeFileSync(file, Buffer.from(r.result.data, 'base64'))
  return r.result.data
}

// Elements crossing the right edge, ignoring anything inside a horizontal scroller (carousels, chip rows).
const OVERFLOW_JS = `(() => {
  const W = innerWidth, out = []
  const inHScroll = (el) => { for (let p = el.parentElement; p; p = p.parentElement) { const s = getComputedStyle(p); if (/(auto|scroll)/.test(s.overflowX) && p.scrollWidth > p.clientWidth) return true } return false }
  for (const el of document.querySelectorAll('div,span,img')) {
    const r = el.getBoundingClientRect()
    if (r.width === 0 || r.right <= W + 2 || getComputedStyle(el).position === 'fixed' || inHScroll(el)) continue
    const t = (el.innerText || el.getAttribute('aria-label') || el.tagName).trim().replace(/\\s+/g, ' ').slice(0, 50)
    out.push(t + ' (right edge ' + Math.round(r.right) + 'px)')
  }
  return [...new Set(out)].slice(0, 5)
})()`
const SCROLL_JS = `(() => { const els=[...document.querySelectorAll('div')].filter(d=>{const s=getComputedStyle(d);return /(auto|scroll)/.test(s.overflowY)&&d.scrollHeight>d.clientHeight+20}); const el=els.sort((a,b)=>b.scrollHeight-a.scrollHeight)[0]; if(!el) return 0; const b=el.scrollTop; el.scrollTop+=el.clientHeight-120; return el.scrollTop-b })()`
// Pixel diff in the page itself (canvas), so no image library is needed.
const diffJs = (a, b) => `(async () => {
  const load = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = 'data:image/png;base64,' + src })
  const [x, y] = await Promise.all([load(${JSON.stringify(a)}), load(${JSON.stringify(b)})])
  if (x.width !== y.width || x.height !== y.height) return 1
  const c = new OffscreenCanvas(x.width, x.height), g = c.getContext('2d')
  g.drawImage(x, 0, 0); const d1 = g.getImageData(0, 0, x.width, x.height).data
  g.clearRect(0, 0, x.width, x.height); g.drawImage(y, 0, 0); const d2 = g.getImageData(0, 0, x.width, x.height).data
  let diff = 0
  for (let i = 0; i < d1.length; i += 4) if (Math.abs(d1[i]-d2[i]) + Math.abs(d1[i+1]-d2[i+1]) + Math.abs(d1[i+2]-d2[i+2]) > 48) diff++
  return diff / (d1.length / 4)
})()`

const report = []
const name = (route, w, n) => `${w}-${route.replace(/[^a-z0-9]+/gi, '_').replace(/^_|_$/g, '') || 'home'}-${n}.png`

async function checkRoute(route, w) {
  errors = []
  await go(route)
  // UI_EVAL='<js>': run in the page after load (e.g. tap a muscle to open its sheet), then let it settle.
  if (process.env.UI_EVAL) { await evaluate(process.env.UI_EVAL); await sleep(2500) }
  const landed = await evaluate('location.pathname + location.search')
  const overflow = await evaluate(OVERFLOW_JS)
  const files = []
  let n = 1
  files.push(name(route, w, n)); await shot(join(RUN, files.at(-1)))
  while (n < 4 && (await evaluate(SCROLL_JS)) > 0) { await sleep(600); n++; files.push(name(route, w, n)); await shot(join(RUN, files.at(-1))) }
  report.push({ route, width: w, landed, overflow, errors: [...new Set(errors)].slice(0, 5), files })
}

// Signed-out screens first, then sign in through the real form.
if (!ONLY) for (const w of WIDTHS) { await setWidth(w); for (const r of PUBLIC_ROUTES) await checkRoute(r, w) }
await setWidth(375)
await go('/login', 5000)
const login = await evaluate(`(() => { const set=(el,v)=>{Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,v);el.dispatchEvent(new Event('input',{bubbles:true}))}; const ins=[...document.querySelectorAll('input')]; const em=ins.find(i=>i.type==='email'||/mail/i.test(i.placeholder||'')), pw=ins.find(i=>i.type==='password'); if(!em||!pw) return 'login form not found'; set(em, ${JSON.stringify(email)}); set(pw, ${JSON.stringify(password)}); const b=[...document.querySelectorAll('[role=button],button')].find(b=>/^sign in$/i.test(b.innerText.trim())); if(!b) return 'sign-in button not found'; b.click(); return 'ok' })()`)
await sleep(6000)
const after = await evaluate('location.pathname')
if (login !== 'ok' || after === '/login') { console.error(`✗ Could not sign in as Coach (${login}, at ${after}). Run \`npm run seed:demo\`.`); process.exit(1) }
for (const w of WIDTHS) { await setWidth(w); for (const r of ONLY ?? ROUTES) await checkRoute(r, w) }

// Baseline compare / approve.
mkdirSync(BASELINE, { recursive: true })
const hadBaseline = readdirSync(BASELINE).some((f) => f.endsWith('.png'))
for (const r of report) {
  r.visualChange = []
  for (const f of r.files) {
    const base = join(BASELINE, f)
    if (APPROVE || !hadBaseline) { copyFileSync(join(RUN, f), base); continue }
    if (!existsSync(base)) { r.visualChange.push(`${f}: new screen`); continue }
    const ratio = await evaluate(diffJs(readFileSync(base).toString('base64'), readFileSync(join(RUN, f)).toString('base64')))
    if (ratio > DIFF_WARN) r.visualChange.push(`${f}: ${(ratio * 100).toFixed(1)}% changed`)
  }
}
ws.close()
chrome.kill()
writeFileSync(join(RUN, 'report.json'), JSON.stringify(report, null, 2))

let failed = 0
let review = 0
for (const r of report) {
  const bad = r.errors.length || r.overflow.length
  if (bad) failed++
  if (r.visualChange.length) review++
  const mark = bad ? '✗' : r.visualChange.length ? '△' : '✓'
  console.log(`${mark} ${String(r.width).padEnd(3)} ${r.route}${r.landed !== r.route ? `  → landed on ${r.landed}` : ''}`)
  for (const e of r.errors) console.log(`     error: ${e}`)
  for (const o of r.overflow) console.log(`     off-screen: ${o}`)
  for (const v of r.visualChange) console.log(`     changed: ${v}`)
}
console.log(`\n${report.length - failed} clean, ${failed} with errors/overflow, ${review} with visual changes to review.`)
console.log(APPROVE || !hadBaseline ? `Baseline ${APPROVE ? 'updated' : 'created'}: ${BASELINE}` : `Screens: ${RUN}  ·  approve with: npm run test:ui -- --approve`)
process.exit(failed ? 1 : 0)
