#!/bin/sh
set -eu

if [ "$#" -gt 1 ]; then
  printf 'Usage: %s [image:tag]\n' "$0" >&2
  exit 2
fi

script_dir=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
repo_root=$(CDPATH= cd -- "$script_dir/../.." && pwd)
image=${1:-estbike-api:local}

DOCKER_BUILDKIT=1 docker build \
  --platform linux/arm64 \
  --file "$script_dir/Dockerfile" \
  --tag "$image" \
  "$repo_root"
