#!/usr/bin/env bash
# Build Linux + Windows releases inside Docker, export them to ./dist.
# Uses a dedicated buildx builder, so all build cache lives in one container volume
# that `scripts/docker-build.sh clean` removes completely.
set -euo pipefail

BUILDER=localdiff-builder
ROOT="$(cd "$(dirname "$0")/.." && pwd)"

if [[ "${1:-}" == "clean" ]]; then
  docker buildx rm --force "$BUILDER" 2>/dev/null || true
  docker image rm moby/buildkit:buildx-stable-1 2>/dev/null || true
  echo "Removed builder $BUILDER and its cache."
  exit 0
fi

docker buildx inspect "$BUILDER" >/dev/null 2>&1 || docker buildx create --name "$BUILDER" --driver docker-container >/dev/null

# Export into a temporary folder first, so a failed or interrupted build never touches
# the previous results in dist/. Only the linux/ and windows/ folders are replaced.
STAGING="$ROOT/.dist-staging"
rm -rf "$STAGING"
# Always stop the builder container afterwards (its cache is kept for the next build).
trap 'rm -rf "$STAGING"; docker buildx stop "$BUILDER" >/dev/null 2>&1 || true' EXIT
docker buildx build \
  --builder "$BUILDER" \
  --file "$ROOT/Dockerfile.build" \
  --target export \
  --progress plain \
  --output "type=local,dest=$STAGING" \
  "$ROOT"

mkdir -p "$ROOT/dist"
for d in linux windows; do
  rm -rf "$ROOT/dist/$d"
  mv "$STAGING/$d" "$ROOT/dist/$d"
done

echo
echo "Artifacts:"
find "$ROOT/dist" -type f -exec ls -lh {} \; | awk '{print $5, $9}'
echo
echo "To free all Docker disk space used by this build: scripts/docker-build.sh clean"
