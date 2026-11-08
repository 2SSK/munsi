import 'jsr:@supabase/functions-js/edge-runtime.d.ts';
import { createClient } from 'jsr:@supabase/supabase-js@2';

function errorResponse(message: string, status = 400): Response {
  return new Response(JSON.stringify({ error: message }), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}
function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

const SUPPORTED_EVENTS = new Set([
  'payment.completed',
  'payment.failed',
  'subscription.created',
  'subscription.cancelled',
]);

/**
 * webhook-handler – receives external webhooks (e.g. from payment processors)
 * and writes events to audit_logs for traceability.
 *
 * Authentication: shared secret via X-Webhook-Secret header.
 * Set WEBHOOK_SECRET in Supabase Edge Function secrets.
 *
 * verify_jwt: false  (uses its own secret-based auth)
 */
Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, {
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': 'content-type, x-webhook-secret',
      },
    });
  }

  if (req.method !== 'POST') return errorResponse('Method not allowed', 405);

  const secret = req.headers.get('x-webhook-secret');
  const expectedSecret = Deno.env.get('WEBHOOK_SECRET');
  if (!secret || secret !== expectedSecret) {
    console.warn('[webhook-handler] Invalid webhook secret');
    return errorResponse('Forbidden', 403);
  }

  let payload: Record<string, unknown>;
  try { payload = await req.json(); }
  catch { return errorResponse('Invalid JSON body'); }

  const event = payload.event as string | undefined;
  if (!event || !SUPPORTED_EVENTS.has(event)) {
    return errorResponse(`Unsupported event: ${event}`);
  }

  const supabase = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    { auth: { persistSession: false } }
  );

  try {
    const { error: logError } = await supabase.from('audit_logs').insert({
      table_name: 'webhook_events',
      operation: event,
      new_data: payload,
      user_id: (payload.user_id as string) ?? null,
    });
    if (logError) console.error('[webhook-handler] Failed to log webhook:', logError);

    switch (event) {
      case 'payment.completed':
        // TODO: create a transaction record linked to the external payment
        console.log('[webhook-handler] payment.completed', payload.payment_id);
        break;
      case 'subscription.created':
      case 'subscription.cancelled':
        // TODO: update user subscription metadata in profiles.metadata
        console.log(`[webhook-handler] ${event}`, payload.subscription_id);
        break;
    }

    return jsonResponse({ received: true, event });
  } catch (err) {
    console.error('[webhook-handler]', err);
    return errorResponse('Internal server error', 500);
  }
});
