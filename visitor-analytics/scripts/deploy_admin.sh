#!/usr/bin/env bash
# Deploy the live owner analytics dashboard (hostai.kz/analytics) to Cloud Run.
# The Cloud Run service keeps its historical name, hostai-visitor-admin.
# hostai.kz/admin is a different product: the HostAI Admin console in sj-test-vision.
set -euo pipefail

PROJECT="${GCP_PROJECT:-hostai-505414}"
REGION="${REGION:-asia-south1}"
SERVICE="${SERVICE:-hostai-visitor-admin}"
AR_REPO="${AR_REPO:-hostai-visitor-admin}"
TAG="$(date +%Y%m%d%H%M%S)"
IMAGE="${REGION}-docker.pkg.dev/${PROJECT}/${AR_REPO}/${SERVICE}:${TAG}"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
VISION_URL="${VISION_BASE_URL:-https://sj-test-vision-rcngn7e2aa-el.a.run.app}"

gcloud config set project "$PROJECT" >/dev/null
gcloud services enable run.googleapis.com artifactregistry.googleapis.com cloudbuild.googleapis.com secretmanager.googleapis.com --quiet

if ! gcloud artifacts repositories describe "$AR_REPO" --location="$REGION" >/dev/null 2>&1; then
  gcloud artifacts repositories create "$AR_REPO" \
    --repository-format=docker \
    --location="$REGION" \
    --description="HostAI visitor owner admin"
fi

# Bootstrap session secret if missing
if ! gcloud secrets describe hostai-admin-session-secret >/dev/null 2>&1; then
  openssl rand -hex 32 | gcloud secrets create hostai-admin-session-secret \
    --replication-policy=automatic --data-file=-
fi

# Bootstrap owners JSON if missing (edit later / replace with Sheet)
if ! gcloud secrets describe hostai-admin-owners-json >/dev/null 2>&1; then
  printf '%s\n' '[{"email":"owner@hostai.kz","venue_id":"demo","password":"ChangeMeNow!","name":"Demo Owner","active":true}]' \
    | gcloud secrets create hostai-admin-owners-json --replication-policy=automatic --data-file=-
fi

# Tenant ledger Sheet (source of truth for owner logins). Override with OWNERS_SHEET_ID=...
OWNERS_SHEET_ID="${OWNERS_SHEET_ID:-1RYXdVHz4glg8ks5ExFD0mtxDRyFvbyYWHJlUhsq4WDk}"
OWNERS_SHEET_RANGE="${OWNERS_SHEET_RANGE:-owners!A:Z}"

# Runtime SA needs Secret Accessor
PROJECT_NUMBER="$(gcloud projects describe "$PROJECT" --format='value(projectNumber)')"
RUNTIME_SA="${PROJECT_NUMBER}-compute@developer.gserviceaccount.com"
for SEC in hostai-admin-session-secret hostai-admin-owners-json hostai-admin-google-sa-json hostai-dashboard-api-key hostai-owner-smtp-password; do
  if gcloud secrets describe "$SEC" >/dev/null 2>&1; then
    gcloud secrets add-iam-policy-binding "$SEC" \
      --member="serviceAccount:${RUNTIME_SA}" \
      --role="roles/secretmanager.secretAccessor" \
      --quiet >/dev/null || true
  fi
done

echo "==> Building ${IMAGE}"
gcloud builds submit "$ROOT" \
  --config="$ROOT/cloudbuild.admin.yaml" \
  --substitutions=_SHORT_SHA="$TAG" \
  --timeout=1200

DEPLOY_IMAGE="gcr.io/${PROJECT}/hostai-visitor-admin:${TAG}"

SMTP_SECRET=""
if gcloud secrets describe hostai-owner-smtp-password --project="$PROJECT" >/dev/null 2>&1; then
  SMTP_SECRET=",SMTP_PASS=hostai-owner-smtp-password:latest"
fi

echo "==> Deploying Cloud Run ${SERVICE}"
# Keep tag `analytics` for the LB tagged URL, and always shift 100% traffic
# onto the new revision (pinned old revisions previously hid successful builds).
gcloud run deploy "$SERVICE" \
  --image="$DEPLOY_IMAGE" \
  --region="$REGION" \
  --platform=managed \
  --allow-unauthenticated \
  --memory=1Gi \
  --cpu=1 \
  --min-instances=1 \
  --max-instances=4 \
  --port=8080 \
  --tag=analytics \
  --set-env-vars="DATA_MODE=live,BASE_PATH=/analytics,NEXT_PUBLIC_BASE_PATH=/analytics,VISION_BASE_URL=${VISION_URL},OWNERS_SHEET_ID=${OWNERS_SHEET_ID},OWNERS_SHEET_RANGE=${OWNERS_SHEET_RANGE},SMTP_HOST=mail.hostai.kz,SMTP_PORT=587,SMTP_USER=sj@hostai.kz,SMTP_FROM=sj@hostai.kz" \
  --set-secrets="SESSION_SECRET=hostai-admin-session-secret:latest,OWNERS_JSON=hostai-admin-owners-json:latest,GOOGLE_SERVICE_ACCOUNT_JSON=hostai-admin-google-sa-json:latest,DASHBOARD_API_KEY=hostai-dashboard-api-key:latest${SMTP_SECRET}" \
  --quiet

NEW_REV="$(gcloud run services describe "$SERVICE" --region="$REGION" --format='value(status.latestCreatedRevisionName)')"
echo "==> Routing 100% traffic to ${NEW_REV}"
gcloud run services update-traffic "$SERVICE" \
  --region="$REGION" \
  --to-revisions="${NEW_REV}=100" \
  --quiet

SERVICE_URL="$(gcloud run services describe "$SERVICE" --region="$REGION" --format='value(status.url)')"
echo ""
echo "OK ${SERVICE} → ${SERVICE_URL} (revision ${NEW_REV})"
echo "Owners: https://www.hostai.kz/analytics  (login: /analytics/login; service: ${SERVICE_URL}/analytics)"
echo "Tenant sheet: https://docs.google.com/spreadsheets/d/${OWNERS_SHEET_ID}/edit (tab owners)"
echo "Load balancer routes: scripts/lb_route_admin.md"
echo "HostAI Admin console (separate product): https://hostai.kz/admin"
