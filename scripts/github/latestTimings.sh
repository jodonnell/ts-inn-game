#!/bin/sh
# Brings seconds.json up to date by the last run at GitHub that passed, so that the unit tests
# are split evenly over the machines. It stays as it is if there is no such run.
#
#   scripts/github/latestTimings.sh
#
# Only of combat and main, as those run all tests.
folder=$(mktemp -d) || exit 1
trap 'rm -rf "$folder"' EXIT
for branch in combat main; do
  # Some only changed docs, and have no reports.
  for run in $(gh run list --workflow tests.yml --branch $branch --status success --limit 5 --json databaseId --jq '.[].databaseId'); do
    rm -rf "$folder/reports"
    gh run download "$run" --pattern 'report-unit-*' --dir "$folder/reports" 2>/dev/null || continue
    node scripts/github/timings.ts "$folder/reports" >"$folder/seconds.json" || continue
    cp "$folder/seconds.json" scripts/github/seconds.json
    echo "Split by how long the tests took in run $run, of $branch"
    exit 0
  done
done
echo "No run to go by: split by seconds.json as it is"
