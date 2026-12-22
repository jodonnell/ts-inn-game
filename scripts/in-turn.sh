#!/bin/sh
# Runs a command when it is its turn: one at a time over all worktrees.
#
#   scripts/in-turn.sh vitest run
#   scripts/in-turn.sh --quick eslint src
#
# Quick commands have a line of their own, so that they don't wait for a whole
# test suite: at most one long and one quick command run at once.
#
# Two test suites at once need more memory than there may be, and then both take
# far longer than one after the other. The system holds the lock, so it is let go
# even when a run is killed.
lock=${IN_TURN_LOCK:-$(git rev-parse --path-format=absolute --git-common-dir)/in-turn.lock} || exit 1
if [ "$1" = --quick ]; then
  shift
  lock=$lock.quick
fi

if command -v lockf >/dev/null; then # macOS
  is_free() { lockf -k -s -t 0 "$lock" true; }
  set -- lockf -k "$lock" "$@"
elif command -v flock >/dev/null; then # Linux
  is_free() { flock -n "$lock" true; }
  set -- flock "$lock" "$@"
else
  echo "No lockf or flock here: not waiting for other test runs." >&2
  exec "$@"
fi

is_free || echo "Waiting for the tests or checks of another worktree to finish..." >&2
exec "$@"
