#!/usr/bin/env bash
set -euo pipefail

PLUGIN_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
PLUGIN_NAME=$(python3 -c "import json; print(json.load(open('${PLUGIN_DIR}/plugin.json'))['name'])")
OUT_DIR="${PLUGIN_DIR}/out"

printf 'Building plugin %s in %s\n' "${PLUGIN_NAME}" "${PLUGIN_DIR}"
mkdir -p "${OUT_DIR}"

docker run --rm \
  --platform linux/amd64 \
  -v "${PLUGIN_DIR}:/plugin" \
  -v /plugin/node_modules \
  -w /plugin \
  ghcr.io/steamdeckhomebrew/builder:latest \
  sh -c "pnpm install --frozen-lockfile && pnpm build"

python3 "${PLUGIN_DIR}/scripts/package.py"
