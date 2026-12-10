// Edge Function: send-push
// Triggered by a Database Webhook on INSERT into `workout_checkins` and `messages`
// (Supabase Dashboard -> Database -> Webhooks). Sends a Web Push to the other squad members.
//
// Required secrets (supabase secrets set ...): VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT (mailto:you@example.com)
import { createClient } from 'npm:@supabase/supabase-js@2'
import webpush from 'npm:web-push@3'

webpush.setVapidDetails(
  Deno.env.get('VAPID_SUBJECT')!,
  Deno.env.get('VAPID_PUBLIC_KEY')!,
  Deno.env.get('VAPID_PRIVATE_KEY')!,
)

type WebhookPayload = {
  type: 'INSERT'
  table: 'workout_checkins' | 'messages'
  record: Record<string, any>
}

Deno.serve(async (req) => {
  const payload = (await req.json()) as WebhookPayload
  const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)

  const authorId: string = payload.record.user_id
  const { data: author } = await supabase.from('profiles').select('display_name').eq('id', authorId).single()
  const name = author?.display_name ?? 'Someone'

  // Work out which squads / recipients are affected.
  let squadIds: string[] = []
  if (payload.table === 'messages') {
    squadIds = [payload.record.squad_id]
  } else {
    const { data } = await supabase.from('squad_members').select('squad_id').eq('user_id', authorId)
    squadIds = (data ?? []).map((r) => r.squad_id)
  }
  if (!squadIds.length) return new Response('no squads')

  const { data: members } = await supabase
    .from('squad_members')
    .select('user_id')
    .in('squad_id', squadIds)
    .neq('user_id', authorId)
  const recipientIds = [...new Set((members ?? []).map((m) => m.user_id))]
  if (!recipientIds.length) return new Response('no recipients')

  const { data: subs } = await supabase.from('push_subscriptions').select('*').in('user_id', recipientIds)

  const message =
    payload.table === 'messages'
      ? { title: name, body: String(payload.record.body).slice(0, 120), url: `/squads/${payload.record.squad_id}` }
      : { title: 'REPULSE', body: `${name} just checked in a workout 💪`, url: '/' }

  await Promise.all(
    (subs ?? []).map(async (s) => {
      try {
        await webpush.sendNotification(
          { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
          JSON.stringify(message),
        )
      } catch (err: any) {
        // Subscription expired / revoked – clean it up.
        if (err?.statusCode === 404 || err?.statusCode === 410) {
          await supabase.from('push_subscriptions').delete().eq('id', s.id)
        }
      }
    }),
  )

  return new Response('sent')
})
