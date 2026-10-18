# feedback-notify

Emails the owner when someone submits feedback in the app
(Settings → Feedback). The app saves the row to `public.feedback`
(migration `017_feedback.sql`) and then calls this function with the row id,
fire-and-forget. Email is best-effort: if it fails, the feedback is still saved.

- Auth: the app's user JWT (default `verify_jwt`). The function re-checks the
  user with `auth.getUser()`, reads the row with the service role and refuses
  rows the caller doesn't own (403).
- SMTP: nodemailer over **port 465 with TLS** (`secure: true`). Supabase Edge
  Functions block outbound 25 and 587, so a 587/STARTTLS setup will not work.
- Not configured: if any SMTP secret is missing it returns
  `200 { "emailed": false, "reason": "not_configured" }`.
- Rate limit: 5 emails per user per rolling hour (`429`, feedback still saved).
- User text is HTML-escaped in the HTML part; a plain-text part is sent too.
  Reply-To is the user's auth-verified email.

`SUPABASE_URL`, `SUPABASE_ANON_KEY` and `SUPABASE_SERVICE_ROLE_KEY` are
provided automatically.

## Secrets

Same names as the sskbtw.xyz contact form. The SMTP account must accept
implicit TLS on 465.

```bash
npx supabase secrets set --project-ref llkyvmrsadrwiawbfcyt \
  SMTP_HOST=smtp.example.com \
  SMTP_USER=you@example.com \
  SMTP_PASS='app-password' \
  CONTACT_EMAIL=you@example.com
```

`SMTP_USER` is also the From address.

## Deploy

Apply the migration first (`supabase/migrations/017_feedback.sql`), then:

```bash
npx supabase functions deploy feedback-notify --project-ref llkyvmrsadrwiawbfcyt
```

## Test

```bash
curl -i -X POST \
  "https://llkyvmrsadrwiawbfcyt.supabase.co/functions/v1/feedback-notify" \
  -H "Authorization: Bearer <user access token>" \
  -H "Content-Type: application/json" \
  -d '{"id":"<feedback row id owned by that user>"}'
```

Logs: Supabase dashboard → Edge Functions → feedback-notify → Logs.

The pure parts (escaping, rate-limit decision, email composition, env
parsing) are in `lib.ts` and tested by Jest
(`npx jest supabase/functions/feedback-notify`).
