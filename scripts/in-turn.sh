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
# far longer than one after the other.
#
# The command itself holds the lock, in the place of this script, as an open file.
# So stopping a run stops the command, and what it may leave running keeps the
# lock until it ends too: a killed run never goes on beside the next one.
#
# A run in turn may start another, as `in-turn.sh npm run test` does: that one is
# part of its turn, and doesn't wait for it. IN_TURN_HELD is the lock it has.
lock=${IN_TURN_LOCK:-$(git -C "$(dirname "$0")" rev-parse --path-format=absolute --git-common-dir)/in-turn.lock} || exit 1
if [ "$1" = --quick ]; then
  shift
  lock=$lock.quick
fi

case $lock in
  "$IN_TURN_HELD" | "$IN_TURN_HELD.quick") exec "$@" ;;
esac
export IN_TURN_HELD="$lock"

if command -v lockf >/dev/null; then # macOS
  take() { lockf -s "$@" 9; }
  now="-t 0"
  # Asks again each second. Left to wait by itself, lockf keeps more than half a core
  # busy all the while, and with a few in line the tests they wait for time out.
  wait_for_turn() {
    until take -t 0; do
      [ $? -eq 75 ] || return 1 # Any other code isn't that somebody else has it.
      sleep 1
    done
  }
elif command -v flock >/dev/null; then # Linux
  take() { flock "$@" 9; }
  now=-n
  wait_for_turn() { take; }
else
  echo "No lockf or flock here: not waiting for other test runs." >&2
  exec "$@"
fi

exec 9>>"$lock" || exit 1
# shellcheck disable=SC2086 # two words on macOS
if ! take $now; then
  echo "Waiting for the tests or checks of another worktree to finish..." >&2
  wait_for_turn || exit 1
fi
exec "$@"
