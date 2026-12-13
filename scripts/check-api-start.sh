#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "${BASH_SOURCE[0]}")/.."
project="${COMPOSE_PROJECT_NAME:-expenses-startup-${RANDOM}-$$}"
export API_PORT="${API_PORT:-28000}"
cleanup() {
  docker compose -p "$project" down -v --remove-orphans
}
trap cleanup EXIT
cleanup

docker compose -p "$project" up --build -d api
if ! result=$(curl --fail --silent --show-error --retry 20 --retry-all-errors \
  --retry-delay 1 --max-time 3 --write-out ' %{http_code}' \
  "http://127.0.0.1:$API_PORT/api/expenses") || [[ "$result" != '[] 200' ]]; then
  docker compose -p "$project" logs api migrate
  echo "Expected HTTP 200 with an empty list, received: ${result:-no response}" >&2
  exit 1
fi
echo "Backend startup passed (GET /api/expenses: HTTP 200 with [])."
