// Edge Function: POST /functions/v1/sync-steps
// Used by the iPhone Shortcut. Header `x-sync-token: <token>`, JSON body { steps: number, date?: "YYYY-MM-DD" }.
// The token is created in the app (Profile -> Steps sync) and only its SHA-256 hash is stored.
import { createClient } from 'npm:@supabase/supabase-js@2'

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'content-type, x-sync-token',
}

async function sha256Hex(text: string) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'content-type': 'application/json' } })

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405)

  const token = req.headers.get('x-sync-token')
  if (!token) return json({ error: 'Missing x-sync-token' }, 401)

  const body = await req.json().catch(() => null)
  const steps = Number(body?.steps)
  if (!Number.isFinite(steps) || steps < 0 || steps > 200000) return json({ error: 'Invalid steps' }, 400)

  const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)

  const { data: row } = await supabase
    .from('sync_tokens')
    .select('user_id')
    .eq('token_hash', await sha256Hex(token))
    .maybeSingle()
  if (!row) return json({ error: 'Invalid token' }, 401)

  const date =
    typeof body?.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.date)
      ? body.date
      : new Date(Date.now() + 5.5 * 3600 * 1000).toISOString().slice(0, 10) // IST fallback

  const { error } = await supabase.from('step_logs').upsert({
    user_id: row.user_id,
    log_date: date,
    steps: Math.round(steps),
    source: 'shortcut',
    updated_at: new Date().toISOString(),
  })
  if (error) return json({ error: error.message }, 500)

  return json({ ok: true, date, steps: Math.round(steps) })
})
