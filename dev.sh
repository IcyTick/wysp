
#!/usr/bin/env bash

set -Eeuo pipefail

# Resolve project root from this script's location
PROJECT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"

WEB_URL="${WEB_URL:-http://localhost:5173}"
API_DOCS_URL="${API_DOCS_URL:-http://localhost:3000/api/docs}"

echo "=================================="
echo "       WYSP Development Launcher"
echo "=================================="
echo

cd "$PROJECT_DIR"

# Check required commands
for cmd in docker pnpm konsole xdg-open; do
    if ! command -v "$cmd" >/dev/null 2>&1; then
        echo "ERROR: Required command '$cmd' is not installed."
        exit 1
    fi
done

# Check Docker permissions
if ! docker info >/dev/null 2>&1; then
    echo "ERROR: Cannot access Docker."
    echo "Try: sudo usermod -aG docker \$USER"
    echo "Then log out and log back in."
    exit 1
fi

# Check dependencies
if [[ ! -d "$PROJECT_DIR/node_modules" ]]; then
    echo "ERROR: Dependencies are missing."
    echo "Run: pnpm install"
    exit 1
fi

# Check API environment
if [[ ! -f "$PROJECT_DIR/apps/api/.env" ]]; then
    echo "ERROR: apps/api/.env is missing."
    echo "Create it from apps/api/.env.example and configure DATABASE_URL."
    exit 1
fi

if ! grep -Eq '^DATABASE_URL=.+[^[:space:]]' "$PROJECT_DIR/apps/api/.env"; then
    echo "ERROR: DATABASE_URL is missing or empty in apps/api/.env."
    exit 1
fi

PNPM_BIN="$(command -v pnpm)"
NODE_BIN="$(command -v node)"

if [[ ! -x "$PNPM_BIN" || ! -x "$NODE_BIN" ]]; then
    echo "ERROR: pnpm or node executable not found."
    exit 1
fi

NODE_BIN_DIR="$(dirname "$NODE_BIN")"

# Start PostgreSQL
echo "[1/4] Starting PostgreSQL..."
docker compose up -d --wait postgres

echo
echo "[2/4] PostgreSQL is healthy."

# Launch backend
echo "[3/4] Starting backend..."

konsole --separate -e bash -lc '
    export PATH="$2:$PATH"
    cd "$1" || exit 1

    echo "WYSP Backend"
    echo "============"
    pnpm --filter @wysp/api dev

    echo
    echo "Backend stopped. Press Enter to close."
    read -r
' _ "$PROJECT_DIR" "$NODE_BIN_DIR" &

# Launch frontend
echo "[4/4] Starting frontend..."

konsole --separate -e bash -lc '
    export PATH="$2:$PATH"
    cd "$1" || exit 1

    echo "WYSP Frontend"
    echo "============="
    pnpm --filter @wysp/web dev

    echo
    echo "Frontend stopped. Press Enter to close."
    read -r
' _ "$PROJECT_DIR" "$NODE_BIN_DIR" &

# Give Vite a moment to initialize
sleep 10

echo
echo "Opening WYSP in your browser..."
xdg-open "$WEB_URL"

echo
echo "=================================="
echo " WYSP launch commands submitted."
echo "=================================="
echo "Frontend:  $WEB_URL"
echo "API docs:  $API_DOCS_URL"
echo
echo "To stop the applications, press Ctrl+C"
echo "in their respective terminal windows."
