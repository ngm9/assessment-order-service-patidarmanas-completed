#!/usr/bin/env bash
set -e

TASK_DIR="/root/task"
COMPOSE_FILE="$TASK_DIR/docker-compose.yml"

echo "[run.sh] Starting containers with docker-compose..."
docker-compose -f "$COMPOSE_FILE" up -d

# Wait for MongoDB to be ready
echo "[run.sh] Waiting for MongoDB to be ready..."
MAX_RETRIES=30
RETRY_COUNT=0

until docker exec utkrusht_mongo mongosh --quiet --eval "db.runCommand({ ping: 1 })" >/dev/null 2>&1; do
  RETRY_COUNT=$((RETRY_COUNT+1))
  if [ "$RETRY_COUNT" -ge "$MAX_RETRIES" ]; then
    echo "[run.sh] MongoDB did not become ready in time. Exiting."
    docker-compose -f "$COMPOSE_FILE" logs mongo || true
    exit 1
  fi
  echo "[run.sh] MongoDB not ready yet, retrying ($RETRY_COUNT/$MAX_RETRIES)..."
  sleep 2
done

echo "[run.sh] MongoDB is ready. Verifying API service..."

# Wait for API to be ready
MAX_API_RETRIES=30
API_RETRY=0

until curl -sSf http://localhost:3000/health >/dev/null 2>&1; do
  API_RETRY=$((API_RETRY+1))
  if [ "$API_RETRY" -ge "$MAX_API_RETRIES" ]; then
    echo "[run.sh] API did not become ready in time. Exiting."
    docker-compose -f "$COMPOSE_FILE" logs api || true
    exit 1
  fi
  echo "[run.sh] API not ready yet, retrying ($API_RETRY/$MAX_API_RETRIES)..."
  sleep 2
done

echo "[run.sh] API is responding correctly. Deployment successful."
docker-compose -f "$COMPOSE_FILE" ps
