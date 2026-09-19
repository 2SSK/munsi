# Phase 2 E2E — Google Auth on Device (Manual)

**Status:** Code complete (`dev` @ b8a5ad3) · Supabase console prepped · **Remaining Phase 2 work: run this checklist on a real device and mark the ROADMAP 2.4 box when green.**

Goal: prove the real Google OAuth flow end-to-end (auth browser → deep-link return → session persistence → sign-out guard → `profiles` row seeded).

---

## Preconditions

| # | Item | Check |
|---|------|-------|
| 1 | On branch `dev`, latest code pulled | ☐ |
| 2 | `.env` has `EXPO_PUBLIC_SUPABASE_URL=https://llkyvmrsadrwiawbfcyt.supabase.co` and `EXPO_PUBLIC_SUPABASE_ANON_KEY` (anon, **never** the service role key) | ☐ |
| 3 | Supabase console → Authentication → Providers: **Google** enabled with web client ID/secret; **nonce checks OFF**; **allow-without-email OFF** | ☐ |
| 4 | Supabase console → Authentication → URL Configuration: redirect URLs `munsi://**` and `exp://**`; site URL `https://llkyvmrsadrwiawbfcyt.supabase.co` | ☐ |
| 5 | Physical device with Expo Go installed, on the same network as the dev machine | ☐ |

---

## Start

```bash
EXPO_PUBLIC_USE_MOCKS=false npx expo start
```

Scan the QR code with Expo Go on the device.

> If you land on the app tabs **without** signing in, mock mode is still active — check the env vars above and restart the dev server with `npx expo start -c`.

---

## Checklist

| Step | Do | Expected on device | Verify in Supabase dashboard | Pass |
|------|-----|--------------------|------------------------------|------|
| 1. Boot to login | Open the app in Expo Go from a fresh state | Google sign-in screen renders (branding + "Continue with Google"); **no tabs visible** | — | ☐ |
| 2. Google sign-in | Tap **Continue with Google**, pick a Google account in the browser | Browser redirects back into the app automatically via the `munsi://` deep link; no "Sign-in was cancelled" | — | ☐ |
| 3. Land signed-in | After the deep-link return | App opens on the Personal tab (route guard in `_layout.tsx` redirects to tabs on `SIGNED_IN`) | **Authentication → Users**: the Google account now exists | ☐ |
| 4. Profile row created | — (automatic on sign-up) | — | **Table Editor → `profiles`**: a row exists with `id` = the new user's UID and `full_name` populated from Google | ☐ |
| 5. `currency` seeded as INR | — (automatic via `AuthProvider.syncProfile`) | — | **Table Editor → `profiles`**: `currency = 'INR'`. ⚠️ The schema default is `'USD'` — if you see `USD`, the brand-new-row seeding path is broken (check Supabase edge logs) | ☐ |
| 6. Session persists | Kill the app (swipe from recents), reopen Expo Go | Still signed in — lands on tabs, **no** login screen (session restored from AsyncStorage key `munsi-auth`) | — | ☐ |
| 7. Sign out | Settings → **Sign out** | Returns to the Google sign-in screen; the route guard blocks access to tabs while signed out | — | ☐ |
| 8. Sign back in (optional) | Tap **Continue with Google** again, same account | Same account, data intact (or empty stores if no data recorded yet) | `profiles` row still exists — **not** duplicated | ☐ |

---

## Known caveats

- **Phone OTP is deferred — do NOT enable it** in Supabase (SMS costs). Only Google provider is in scope for Phase 2.
- `exp://**` redirect is only needed for classic Expo Go; `munsi://**` covers the deep-link return from the auth browser (`makeRedirectUri()` output).
- The old ROADMAP text referenced a stale `mscom.sk.munsi://` scheme — the actual scheme in `app.json` is `munsi`.
- `profiles.currency` defaults to `'USD'` in the schema; Munsi's product default is INR, applied by `AuthProvider.syncProfile` only for brand-new rows (existing rows are never clobbered).
- **The anon key in `.env` must be the legacy `eyJ...` JWT format**, not a `sb_publishable_...` key. The installed `@supabase/supabase-js@2.26.0` predates publishable-key support; `flowType: 'pkce'` + `exchangeCodeForSession` (added to `login.tsx`) are verified against the legacy key. Upgrading supabase-js is tracked separately.
- **PKCE exchange is now wired**: after the auth browser returns, `login.tsx` extracts `code` from the callback URL and calls `supabase.auth.exchangeCodeForSession(code)` — this fires `SIGNED_IN` (profile sync) and drives the route guard. If you see a "Sign-in was cancelled"/hang at step 2 → 3 with a new build, confirm `flowType: 'pkce'` is still set in `src/services/supabase/client.ts`.

---

**Definition of done (2.4):** All rows above that apply are marked ☐ → ☑, with no "Sign-in was cancelled", no login-loop, and `profiles.currency = 'INR'` verified in the dashboard.