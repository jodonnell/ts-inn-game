#!/bin/sh
# Plays all recorded games again: sh golden/check.sh [name of a part]
cd "$(dirname "$0")/.." && exec npm run in-turn -- npx vitest run --config golden/vitest.config.ts "${1:-part}"
