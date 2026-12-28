#!/bin/sh
# Has all tests run, builds what is checked out, puts it on the deploy branch, for the live site, and goes
# back to the branch it was on. Stops at the first thing that fails.
set -eu
cd "$(dirname "$0")/.."

if [ -n "$(git status --porcelain)" ]; then
  echo "Not deploying: commit or put aside your changes first." >&2
  exit 1
fi
from=$(git symbolic-ref --quiet --short HEAD || git rev-parse HEAD)
if [ "$from" = deploy ]; then
  echo "Not deploying: the deploy branch has a build on it, not the game." >&2
  exit 1
fi

npm run test:release
npm run build

git checkout -B deploy
trap 'git checkout -f "$from"' EXIT
cp dist/index.html .
mkdir -p assets
cp -R dist/assets/* assets/
git add index.html assets
git commit -m "deploy commit"
git push origin deploy -f
