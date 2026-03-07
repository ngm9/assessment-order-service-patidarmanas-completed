#!/usr/bin/env bash
set -e

TASK_DIR="/root/task"
COMPOSE_FILE="$TASK_DIR/docker-compose.yml"

echo "[kill.sh] Stopping and removing containers, networks, and volumes with docker-compose..."
docker-compose -f "$COMPOSE_FILE" down --volumes --remove-orphans || true

echo "[kill.sh] Removing images related to the task (including mongo)..."
IMAGE_IDS=$(docker images -q | grep -E 'utkrusht-order-processor-optimization|utkrusht_api|mongo' || true)
if [ -n "$IMAGE_IDS" ]; then
  docker rmi -f $IMAGE_IDS || true
fi

echo "[kill.sh] Running global Docker system prune..."
docker system prune -a --volumes -f || true

echo "[kill.sh] Deleting task directory and cached dependencies..."
rm -rf "$TASK_DIR" || true

echo "[kill.sh] Cleanup completed successfully! Droplet is now clean."
