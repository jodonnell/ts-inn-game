#!/bin/sh
# Waits for the tests at GitHub of a commit that is pushed, and says how they went, with the
# names of those that failed, and what takes longer than it may. It fails if they did. If the
# commit had passed before, it links to the run that has all of that.
#
#   scripts/github/wait.sh [commit]
#   scripts/github/wait.sh --all
#
# With --all it has all tests run first, for the last commit of this branch, and waits for
# that: a push runs only those that its changes need.
#
# All by `gh api`, as nothing else of gh works on a cloud VM.
event=push
if [ "$1" = --all ]; then
  shift
  event=workflow_dispatch
fi
commit=$(git rev-parse "${1:-HEAD}") || exit 1
runs=repos/{owner}/{repo}/actions/runs

if [ $event = workflow_dispatch ]; then
  branch=$(git branch --show-current)
  if [ "$(gh api "repos/{owner}/{repo}/commits/$branch" --jq .sha)" != "$commit" ]; then
    echo "GitHub has another commit of $branch: push it first." >&2
    exit 2
  fi
  # One that was asked for earlier isn't meant.
  earlier=$(gh api "$runs?head_sha=$commit&event=$event" --jq '.workflow_runs[0].id // empty')
  gh api -X POST "repos/{owner}/{repo}/actions/workflows/tests.yml/dispatches" -f ref="$branch" || exit 2
fi

# In seconds. The run is there soon after the push, or it never comes. One that was cancelled
# before is of another branch, or made way for one with all tests: neither says anything.
waited=0
until run=$(gh api "$runs?head_sha=$commit" --jq '[.workflow_runs[] | select(.name == "Tests" and .event == "'$event'" and .conclusion != "cancelled" and .id != '${earlier:-0}')][0].id // empty') && [ -n "$run" ]; do
  if [ $waited -ge 120 ]; then
    echo "GitHub has no run of the tests for $commit but cancelled ones, or can't be reached. Is it pushed?" >&2
    exit 2
  fi
  sleep 10
  waited=$((waited + 10))
done

# Longer than its jobs may take, one after another
while ended=$(gh api "$runs/$run" --jq 'select(.status == "completed") | .conclusion'); [ -z "$ended" ]; do
  if [ $waited -ge 2700 ]; then
    echo "Still no end to it: https://github.com, run $run" >&2
    exit 2
  fi
  sleep 15
  waited=$((waited + 15))
done

echo "Run $run: $ended"
last=$(gh api "$runs/$run/jobs?per_page=100" --jq '.jobs[] | select(.name == "All passed") | .id')
log=$([ -z "$last" ] || gh api "repos/{owner}/{repo}/actions/jobs/$last/logs" | sed 's/^[^ ]* //')
echo "$log" | sed -n '/^## Over the time budget/,/^## The slowest/{/^## Over/p;/^- /p;}'
# The link of the run that did test it, if this one had no need to
echo "$log" | grep '^Tested before: '
[ "$ended" = success ] && exit 0
gh api "$runs/$run/jobs?per_page=100" --jq '.jobs[] | select(.conclusion != "success" and .conclusion != "skipped") | "\(.conclusion): \(.name)  \(.html_url)"'
echo "$log" | sed -n '/^## Failed tests/,/^## [OT]/{/^- /p;}'
exit 1
