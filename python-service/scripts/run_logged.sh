#!/usr/bin/env bash
# Usage: scripts/run_logged.sh <test-name> <command...>
# Runs a test and appends one JSON line to $OUT_DIR/runs.jsonl (default /tmp).
name="$1"; shift
start=$(date +%s)
"$@"; code=$?
end=$(date +%s)
passed=$([ $code -eq 0 ] && echo true || echo false)
printf '{"when":"%s","test":"%s","seconds":%d,"passed":%s}\n' \
  "$(date -u +%FT%TZ)" "$name" $((end - start)) "$passed" >> "${OUT_DIR:-/tmp}/runs.jsonl"
exit $code
