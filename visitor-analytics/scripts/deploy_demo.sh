#!/usr/bin/env bash
# Deploy the seeded demo dashboard (hostai.kz/demoanalytics) to Cloud Run.
# Service: hostai-visitor-analytics (europe-west1). Same UI chrome as /analytics.
set -euo pipefail

PROJECT="${GCP_PROJECT:-hostai-505414}"
REGION="${REGION:-europe-west1}"
SERVICE="${SERVICE:-hostai-visitor-analytics}"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"

gcloud config set project "$PROJECT" >/dev/null
gcloud services enable run.googleapis.com cloudbuild.googleapis.com artifactregistry.googleapis.com --quiet

echo "==> Source-deploy ${SERVICE} (BASE_PATH=/demoanalytics, DATA_MODE=demo)"
gcloud run deploy "$SERVICE" \
  --source="$ROOT" \
  --region="$REGION" \
  --platform=managed \
  --allow-unauthenticated \
  --memory=1Gi \
  --cpu=1 \
  --min-instances=0 \
  --max-instances=4 \
  --port=8080 \
  --set-env-vars="DATA_MODE=demo,NEXT_PUBLIC_DATA_MODE=demo,BASE_PATH=/demoanalytics,NEXT_PUBLIC_BASE_PATH=/demoanalytics,DATABASE_URL=file:/app/db/custom.db,NODE_ENV=production" \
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
echo "Public: https://www.hostai.kz/demoanalytics"
echo "Confirm traffic: gcloud run services describe ${SERVICE} --region=${REGION} --format='yaml(status.traffic,status.latestReadyRevisionName)'"
