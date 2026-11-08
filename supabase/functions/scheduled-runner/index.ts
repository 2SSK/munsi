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

/**
 * scheduled-runner – invoked by pg_cron or an external scheduler
 * (e.g. GitHub Actions, Upstash QStash) on a schedule.
 *
 * Tasks:
 *  1. Fetch all active recurring transactions with next_run_at <= NOW()
 *  2. Materialise each as a real transaction row
 *  3. Advance next_run_at by one month
 *
 * Authentication: internal secret via X-Cron-Secret header.
 * Set CRON_SECRET in Supabase Edge Function secrets.
 *
 * verify_jwt: false  (uses its own secret-based auth)
 */
Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, {
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': 'content-type, x-cron-secret',
      },
    });
  }

  if (req.method !== 'POST') return errorResponse('Method not allowed', 405);

  const secret = req.headers.get('x-cron-secret');
  const expectedSecret = Deno.env.get('CRON_SECRET');
  if (!secret || secret !== expectedSecret) {
    console.warn('[scheduled-runner] Invalid cron secret');
    return errorResponse('Forbidden', 403);
  }

  const supabase = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    { auth: { persistSession: false } }
  );

  const now = new Date().toISOString();
  const results: { processed: number; errors: string[] } = { processed: 0, errors: [] };

  try {
    const { data: due, error: fetchError } = await supabase
      .from('recurring_transactions')
      .select('*')
      .eq('is_active', true)
      .lte('next_run_at', now);

    if (fetchError) throw fetchError;
    if (!due || due.length === 0) {
      return jsonResponse({ message: 'No recurring transactions due', processed: 0 });
    }

    for (const rt of due) {
      try {
        const { error: insertError } = await supabase.from('transactions').insert({
          user_id: rt.user_id,
          account_id: rt.account_id,
          category_id: rt.category_id,
          type: rt.type,
          amount: rt.amount,
          currency: rt.currency,
          description: rt.description,
          occurred_at: now,
          status: 'cleared',
          metadata: { source: 'recurring', recurring_id: rt.id },
        });
        if (insertError) throw insertError;

        // Advance by one month (full cron parsing would use a cron library)
        const nextRun = new Date(now);
        nextRun.setMonth(nextRun.getMonth() + 1);

        const { error: updateError } = await supabase
          .from('recurring_transactions')
          .update({ last_run_at: now, next_run_at: nextRun.toISOString() })
          .eq('id', rt.id);
        if (updateError) throw updateError;

        results.processed++;
      } catch (txErr) {
        const msg = txErr instanceof Error ? txErr.message : String(txErr);
        console.error(`[scheduled-runner] Failed recurring tx ${rt.id}:`, msg);
        results.errors.push(`${rt.id}: ${msg}`);
      }
    }

    return jsonResponse(results);
  } catch (err) {
    console.error('[scheduled-runner]', err);
    return errorResponse('Internal server error', 500);
  }
});
