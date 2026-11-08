import 'jsr:@supabase/functions-js/edge-runtime.d.ts';
import { createClient } from 'jsr:@supabase/supabase-js@2';
import nodemailer from 'npm:nodemailer@6.9.16';
import {
  composeFeedbackEmail,
  isRateLimited,
  parseNotifyBody,
  rateLimitWindowStart,
  readSmtpConfig,
  type FeedbackRow,
} from './lib.ts';

/**
 * feedback-notify — emails the owner about one new public.feedback row.
 *
 * Called by the app right after it inserts the row (fire-and-forget), with the
 * user's JWT: POST { id }.
 *
 *   1. Verify the caller (auth.getUser with their JWT).
 *   2. Read the row with the service role and check the caller owns it.
 *   3. If SMTP_HOST / SMTP_USER / SMTP_PASS / CONTACT_EMAIL are not all set,
 *      return 200 { emailed: false } — saving feedback never depends on email.
 *   4. Rate limit: at most RATE_LIMIT_MAX_PER_HOUR emails per user per hour
 *      (counts the user's rows in the last hour) → 429 { emailed: false }.
 *   5. Send via nodemailer over SMTP 465 / TLS (Edge Functions block 25/587).
 *
 * Responses: 200 { emailed: true } | 200 { emailed: false, reason } |
 * 400 bad body | 401 no/invalid JWT | 403 not your row | 404 no such row |
 * 429 rate limited | 502 SMTP failure.
 */

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
  });
}

const FEEDBACK_SELECT =
  'id, user_id, email, rating, type, message, app_version, platform, os_version, device, locale, created_at';

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: CORS_HEADERS });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  const authHeader = req.headers.get('Authorization');
  if (!authHeader?.startsWith('Bearer ')) {
    return json({ error: 'Missing or invalid Authorization header' }, 401);
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
  const userClient = createClient(supabaseUrl, Deno.env.get('SUPABASE_ANON_KEY')!, {
    global: { headers: { Authorization: authHeader } },
    auth: { persistSession: false },
  });
  const {
    data: { user },
    error: authError,
  } = await userClient.auth.getUser();
  if (authError || !user) return json({ error: 'Unauthorized' }, 401);

  const id = parseNotifyBody(await req.json().catch(() => null));
  if (!id) return json({ error: 'Body must be { "id": "<feedback uuid>" }' }, 400);

  const admin = createClient(supabaseUrl, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { persistSession: false },
  });

  const { data: row, error: rowError } = await admin
    .from('feedback')
    .select(FEEDBACK_SELECT)
    .eq('id', id)
    .maybeSingle<FeedbackRow>();
  if (rowError) {
    console.error('[feedback-notify] read failed:', rowError.message);
    return json({ error: 'Could not read feedback' }, 500);
  }
  if (!row) return json({ error: 'Feedback not found' }, 404);
  if (row.user_id !== user.id) return json({ error: 'Forbidden' }, 403);

  const smtp = readSmtpConfig((key) => Deno.env.get(key));
  if (!smtp) return json({ emailed: false, reason: 'not_configured' });

  const { count, error: countError } = await admin
    .from('feedback')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', user.id)
    .gte('created_at', rateLimitWindowStart());
  if (countError) {
    console.error('[feedback-notify] rate-limit count failed:', countError.message);
    return json({ error: 'Could not check rate limit' }, 500);
  }
  if (isRateLimited(count ?? 0)) return json({ emailed: false, reason: 'rate_limited' }, 429);

  const mail = composeFeedbackEmail(row, {
    from: smtp.user,
    to: smtp.to,
    replyTo: user.email ?? null,
  });

  try {
    const transporter = nodemailer.createTransport({
      host: smtp.host,
      port: smtp.port,
      secure: smtp.secure,
      auth: { user: smtp.user, pass: smtp.pass },
    });
    await transporter.sendMail(mail);
    return json({ emailed: true });
  } catch (error) {
    console.error('[feedback-notify] send failed:', error instanceof Error ? error.message : error);
    return json({ emailed: false, reason: 'send_failed' }, 502);
  }
});
