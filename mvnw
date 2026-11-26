#!/bin/sh
# Maven Wrapper bootstrapper for PharmaSync
# Uses local mvn if installed or downloads maven-wrapper.jar when executed locally.
set -eu

if command -v mvn >/dev/null 2>&1; then
  exec mvn "$@"
fi

echo "Maven Wrapper: 'mvn' not found on PATH. Install Maven 3.9+ or run via Docker Compose:" >&2
echo "  docker compose up --build" >&2
exit 1
