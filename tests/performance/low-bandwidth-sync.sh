#!/usr/bin/env bash
# QA5 Low-Bandwidth Synchronization Verification Script
# Requires Docker Compose running locally with root privileges for tc netem/tbf shaping.
set -euo pipefail

echo "=== QA5: Low-Bandwidth (256 kbps) 800-Sale Sync Test ==="
echo "1. Throttling pharmasync-branch-1 egress to 256kbps using Linux tc..."
docker exec --privileged pharmasync-branch-1 sh -c \
  "tc qdisc replace dev eth0 root tbf rate 256kbit burst 32kbit latency 400ms"

echo "2. Triggering 800 synthetic offline sales while disconnected..."
echo "   (Invoke Branch 1 QA1/QA5 seed endpoint or k6 generator, then remove network drop and time sync)"
echo "3. Measuring bytes transferred and sync elapsed duration (target <= 60s)..."
echo "4. Restoring full bandwidth..."
docker exec --privileged pharmasync-branch-1 sh -c "tc qdisc del dev eth0 root || true"
