# Load balancer routes for hostai.kz

URL map: `hostai-landing-map` · project `hostai-505414` · path matcher `hostai-paths`

| Path | Backend service | What it is |
|------|-----------------|------------|
| `/analytics`, `/analytics/*` | `hostai-visitor-admin-ext` → Cloud Run `hostai-visitor-admin` | Live owner analytics (pages, API, assets) |
| `/login`, `/login/` | `hostai-visitor-admin-ext` | Old owner login address; the app redirects to `/analytics/login` |
| `/admin`, `/admin/*` | `sj-test-vision-ext` → Cloud Run `sj-test-vision` | HostAI Admin console (product administration, sign-in required) |
| `/v1`, `/v1/*` | `sj-test-vision-ext` | Vision API (console API under `/v1/admin/*`) |
| `/ops`, `/ops/*` | `sj-test-vision-ext` | Old console address; the app redirects to `/admin` |
| `/demoanalytics`, `/demoanalytics/*` | `hostai-visitor-analytics-be` → Cloud Run `hostai-visitor-analytics` | Seeded demo |
| default | backend bucket `hostai-landing-be` | Landing page |

Naming: **Admin** means only the HostAI product console at `/admin`. Venue
owners use **Analytics** at `/analytics`. The Cloud Run service behind
Analytics still carries its historical name `hostai-visitor-admin`.

### Revisions vs “did we migrate?”

Cloud Run keeps many **revisions** (immutable deploys). Building a new image
does **not** by itself replace what owners see — **traffic %** must point at
the new revision. If a deploy “succeeded” but the UI is unchanged, check
traffic before assuming a git merge or Firestore migrate is missing.
`scripts/deploy_admin.sh` always moves 100% traffic to the latest revision
after deploy.

The rules live in `sj-test-vision/deploy/hostai-landing-map.yaml`; apply with:

```bash
gcloud compute url-maps import hostai-landing-map \
  --source=deploy/hostai-landing-map.yaml --global --project=hostai-505414
```

## Source of truth for tenants

| Concern | Source of truth | Where |
|---------|-----------------|-------|
| Who can log into Analytics + which `venue_id` they see | **Google Sheet** tab `owners` | [Tenant Management](https://docs.google.com/spreadsheets/d/1RYXdVHz4glg8ks5ExFD0mtxDRyFvbyYWHJlUhsq4WDk/edit) |
| Venue / cameras / Telegram / face visits | **Firestore** via the Admin console | `https://hostai.kz/admin` + sj-test-vision |
| Emergency fallback if Sheet is down | Secret `hostai-admin-owners-json` | Secret Manager |

Auth columns (by header name): `email | venue_id | password | owner_name | active`  
Ledger columns (ignored by auth): `venue_name | city | address | device_id | cameras_note | telegram_chat_id | telegram_bot | onboarded_at | owner_phone | timezone | notes`  
Range: `owners!A:Z`. Do **not** put Telegram bot tokens in the Sheet (runtime source of truth is the Admin console).

Bot share: `google-sheet-api@hostai-505414.iam.gserviceaccount.com`.

Onboard flow: create venue + camera in `/admin` (this also writes the Sheet row) → send email/password → owner opens `https://www.hostai.kz/analytics`.
