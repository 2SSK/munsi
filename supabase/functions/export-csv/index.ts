import 'jsr:@supabase/functions-js/edge-runtime.d.ts';
import { createClient } from 'jsr:@supabase/supabase-js@2';

// ---- shared auth helpers (inlined because _shared/ cross-imports are not
//      supported by the Supabase bundler when deploying individual functions) ----
async function getAuthenticatedClient(req: Request) {
  const authHeader = req.headers.get('Authorization');
  if (!authHeader?.startsWith('Bearer ')) {
    throw new Response(JSON.stringify({ error: 'Missing or invalid Authorization header' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });
  }
  const token = authHeader.replace('Bearer ', '');
  const supabase = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_ANON_KEY')!,
    {
      global: { headers: { Authorization: `Bearer ${token}` } },
      auth: { persistSession: false },
    }
  );
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) {
    throw new Response(JSON.stringify({ error: 'Unauthorized' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });
  }
  return { supabase, user };
}

function errorResponse(message: string, status = 400): Response {
  return new Response(JSON.stringify({ error: message }), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

/**
 * export-csv  – generates a CSV of the user's transactions
 * and uploads it to the `exports` storage bucket.
 *
 * Query params:
 *   from  – ISO date string (optional, default: 30 days ago)
 *   to    – ISO date string (optional, default: now)
 *   type  – 'income' | 'expense' | 'transfer' (optional, default: all)
 *
 * Returns: { url: string (signed, 1 hr), path: string, rows: number }
 */
Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, {
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': 'authorization, content-type',
      },
    });
  }

  try {
    const { supabase, user } = await getAuthenticatedClient(req);

    const url = new URL(req.url);
    const fromDate = url.searchParams.get('from') ??
      new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
    const toDate = url.searchParams.get('to') ?? new Date().toISOString();
    const typeFilter = url.searchParams.get('type');

    let query = supabase
      .from('transactions')
      .select(`
        id, type, amount, currency, description, payee, notes, status,
        occurred_at, created_at,
        accounts(name),
        categories(name)
      `)
      .eq('user_id', user.id)
      .eq('is_deleted', false)
      .gte('occurred_at', fromDate)
      .lte('occurred_at', toDate)
      .order('occurred_at', { ascending: false });

    if (typeFilter) query = query.eq('type', typeFilter);

    const { data: transactions, error: fetchError } = await query;
    if (fetchError) throw fetchError;

    const headers = [
      'id', 'date', 'type', 'amount', 'currency',
      'description', 'payee', 'category', 'account', 'notes', 'status',
    ];

    const rows = (transactions ?? []).map((t: Record<string, unknown>) => [
      t.id,
      t.occurred_at,
      t.type,
      t.amount,
      t.currency,
      `"${String(t.description ?? '').replace(/"/g, '""')}"`,
      `"${String(t.payee ?? '').replace(/"/g, '""')}"`,
      `"${String((t.categories as { name: string } | null)?.name ?? '').replace(/"/g, '""')}"`,
      `"${String((t.accounts as { name: string } | null)?.name ?? '').replace(/"/g, '""')}"`,
      `"${String(t.notes ?? '').replace(/"/g, '""')}"`,
      t.status,
    ]);

    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');

    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const objectPath = `${user.id}/${timestamp}-export.csv`;

    const { error: uploadError } = await supabase.storage
      .from('exports')
      .upload(objectPath, csv, { contentType: 'text/csv', upsert: true });
    if (uploadError) throw uploadError;

    const { data: signedData, error: signedError } = await supabase.storage
      .from('exports')
      .createSignedUrl(objectPath, 3600);
    if (signedError) throw signedError;

    return new Response(
      JSON.stringify({ url: signedData.signedUrl, path: objectPath, rows: rows.length }),
      { headers: { 'Content-Type': 'application/json' } }
    );
  } catch (err) {
    if (err instanceof Response) return err;
    console.error('[export-csv]', err);
    return errorResponse('Internal server error', 500);
  }
});
