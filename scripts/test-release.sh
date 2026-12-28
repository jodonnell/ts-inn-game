#!/bin/sh
# Has all tests run for the last commit, which has to be pushed: at GitHub those that don't
# draw, unless they passed there before, and here meanwhile those that do. It fails if any did.
# At the end it says how it goes with running all of them only now: see docs/full-test-runs.md.
cd "$(dirname "$0")/.." || exit 1

at_github() {
  earlier=$(node scripts/github/earlierRun.ts "$(git rev-parse HEAD)")
  if [ -n "$earlier" ]; then
    echo "Tested before: $earlier"
  else
    scripts/github/wait.sh --all
  fi
}

npm run test:e2e:draws &
draws=$!
trap 'kill $draws 2>/dev/null; exit 1' INT TERM
failed=0
at_github || failed=1
wait $draws || {
  echo "The browser tests that draw failed here."
  failed=1
}

# It has no say in whether this may be deployed.
npm run --silent test:review || echo "No review: see above." >&2
exit $failed
