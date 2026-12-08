# Tenant / owner analytics (production)

## Naming

- **Analytics** = live owner app: `https://www.hostai.kz/analytics` (login at `/analytics/login`; the old `https://www.hostai.kz/login` redirects there)
- **Admin** = HostAI product administration console at `https://hostai.kz/admin` (served by `sj-test-vision`, HostAI team only). Never call the owner app “admin”.
- **demo** = seeded SQLite app at `https://hostai.kz/demoanalytics` (say “demo” explicitly)

## Source of truth

1. **Google Sheet `owners` tab** — who logs in and which `venue_id` they get  
   Spreadsheet: https://docs.google.com/spreadsheets/d/1RYXdVHz4glg8ks5ExFD0mtxDRyFvbyYWHJlUhsq4WDk/edit  
   Bot: `google-sheet-api@hostai-505414.iam.gserviceaccount.com`  
   SA JSON secret: `hostai-admin-google-sa-json`

2. **Firestore `sj-test-vision`** (via the Admin console `/admin` + vision APIs) — venues, cameras, visits, faces, **live Telegram bot/chat**

3. **Secret `hostai-admin-owners-json`** — fallback only if Sheet read fails

## Owners columns (`owners` tab)

Auth reads by **header name** (order does not matter). Use range `owners!A:Z`.

| Column | Required | Purpose |
|--------|----------|---------|
| `venue_name` | no | Human venue label (UI / CRM) |
| `venue_id` | **yes** | Firestore / analytics tenant key |
| `city` | no | Ops / sales |
| `address` | no | Ops / sales |
| `device_id` | no | Primary camera MAC (ledger; map in `/admin`) |
| `cameras_note` | no | Freeform camera notes |
| `telegram_chat_id` | no | Ledger only — runtime SoT is `/admin` |
| `telegram_bot` | no | Bot **@username** only — **never** put the bot token in the Sheet |
| `owner_name` | no | Owner display name (alias: `name`) |
| `email` | **yes** | Login |
| `password` | **yes** | Login (Sheet/secret only — never commit) |
| `onboarded_at` | no | ISO date when handed credentials |
| `active` | **yes** | `true` / `false` — inactive rows cannot log in |
| `notes` | no | Freeform ops notes |
| `owner_phone` | no | Optional contact |
| `timezone` | no | Optional, default Asia/Almaty in product |

## Onboard

1. `/admin` → create venue + map `device_id` + set Telegram (this also writes the Sheet row)
2. Check the Sheet row (`active=true`)
3. Send credentials → `https://www.hostai.kz/analytics`
4. Mirror into `hostai-admin-owners-json` only if you want Secret fallback to match

## Product lines

| Line | Venues | Telegram / Sheet |
|------|--------|------------------|
| **retail** | `akula-jubanovyh` | `sj-test-vision` visitor cards + Дубли. No staff schedule Sheet. |
| **horeca** | `hookahplace-estet-2`, `ng-7hills`, `shishka-markova` (Shishka Premium) | VM `fast-api-backend`: per-venue staff Google Sheet + complex on-duty Telegram. Analytics only reads synced visits. |

Do not point HoReCa bot webhooks at vision. Owners Sheet is login→`venue_id` only — not the HoReCa staff schedule spreadsheet.

## Known venues

- `akula-jubanovyh` — Akula Jubanivyh (**retail**); camera `d4:e8:53:8c:f1:c5`
- Owner email on Sheet: `abuomarkazakhi@gmail.com` (password only in Sheet / secret — never commit)
- `hookahplace-estet-2` — Hookah Place Estet. Owner email on Sheet: `nesterovich.a.00@gmail.com`
- HoReCa: add one `owners` row per venue owner with the VM slug as `venue_id` after arrivals are synced into vision Firestore

## Forgot password

On `/analytics/login`, **Забыли пароль?** emails a new password to that owner address and replaces the one in the owners sheet. The previous password is put back if the letter cannot be sent. Mail goes through `mail.hostai.kz` as `sj@hostai.kz`. The mailbox password is Secret Manager `hostai-owner-smtp-password` (`SMTP_PASS`). Without that secret the button does not change any password.

## Env (live)

`DATA_MODE=live` · `BASE_PATH=/analytics` · `OWNERS_SHEET_ID=…` · `OWNERS_SHEET_RANGE=owners!A:Z` · `VISION_BASE_URL=…` · secrets for session + owners JSON + Google SA JSON + `DASHBOARD_API_KEY` (the same secret is set on `sj-test-vision`; without it Vision refuses visitor data)

Deploy: `bash scripts/deploy_admin.sh` (builds a new Cloud Run **revision** and must put **100% traffic** on it — a successful build with traffic still on an old revision looks like “no change”; that is not a git merge or data migrate). KPI definitions: `METRICS.md`.

## Venue separation

One login = one `venue_id`. The session cookie is signed and carries the venue; every API route takes the venue from the session, never from the request, so an owner cannot read another venue. An owner with several venues needs one login per venue.
