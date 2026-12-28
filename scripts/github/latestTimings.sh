#!/bin/sh
# Brings seconds.json up to date by the last run at GitHub that passed, so that the unit tests
# are split evenly over the machines. It stays as it is if there is no such run.
#
#   scripts/github/latestTimings.sh
#
# Only of main and combat, as those run all tests.
folder=$(mktemp -d) || exit 1
trap 'rm -rf "$folder"' EXIT

# Brings it up to date by one run, if that has reports.
bring() {
  rm -rf "$folder/reports"
  gh run download "$1" --pattern 'report-unit-*' --dir "$folder/reports" 2>/dev/null </dev/null &&
    node scripts/github/timings.ts "$folder/reports" >"$folder/seconds.json" &&
    cp "$folder/seconds.json" scripts/github/seconds.json
}

for branch in main combat; do
  gh run list --workflow tests.yml --branch $branch --status success --limit 5 --json databaseId,headSha --jq '.[] | "\(.databaseId) \(.headSha)"' >"$folder/runs"
  while read -r run commit; do
    # Some only changed docs, and have no reports.
    if ! bring "$run"; then
      # Or the commit had passed before, on a branch, and that run has them.
      earlier=$(node scripts/github/earlierRun.ts "$commit" 2>/dev/null) && [ -n "$earlier" ] || continue
      run=${earlier##*/}
      bring "$run" || continue
    fi
    echo "Split by how long the tests took in run $run, for $branch"
    exit 0
  done <"$folder/runs"
done
echo "No run to go by: split by seconds.json as it is"
