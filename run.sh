#!/usr/bin/env bash
# One-command dev launcher: Python agent service + TS app, both from your
# already-filled-in .env files. Run this from the project root:
#   chmod +x run.sh && ./run.sh
set -euo pipefail
cd "$(dirname "$0")"

echo "== Python service: venv + deps =="
# Pick the newest supported interpreter (macOS ships an old python3 by default).
PY_BIN=""
for c in python3.13 python3.12 python3.11; do
  if command -v "$c" >/dev/null 2>&1; then PY_BIN="$c"; break; fi
done
if [[ -z "$PY_BIN" ]]; then
  echo "Python 3.11+ not found. Install it first: brew install python@3.12"
  exit 1
fi
if [[ ! -f python-service/.venv/bin/activate ]]; then
  rm -rf python-service/.venv
  "$PY_BIN" -m venv python-service/.venv
fi
source python-service/.venv/bin/activate
pip install -q -r python-service/requirements.txt
python -m playwright install chromium  # --with-deps is Linux-only; not used on macOS

echo "== Python service: starting on :8000 =="
(cd python-service && exec uvicorn app.main:app --host 0.0.0.0 --port 8000) &
PY_PID=$!

echo "== TS app: deps =="
if command -v bun >/dev/null 2>&1; then PKG=bun; else PKG=npm; fi
$PKG install

echo "== TS app: starting on :3000 =="
trap 'kill $PY_PID 2>/dev/null || true' EXIT
$PKG run dev
