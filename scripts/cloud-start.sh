#!/bin/sh
# Gets a cloud VM ready as a Claude session starts there: the Node that .nvmrc asks for,
# and the packages. See "Working in the cloud" in AGENTS.md. It does nothing elsewhere.
[ "${CLAUDE_CODE_REMOTE:-}" = true ] || exit 0
cd "$(dirname "$0")/.." || exit 1

node=/opt/node$(tr -dc 0-9 <.nvmrc)/bin
if [ -x "$node/node" ]; then
  PATH=$node:$PATH
  # For the commands of the session, which don't come from this script
  [ -z "${CLAUDE_ENV_FILE:-}" ] || echo "export PATH=\"$node:\$PATH\"" >>"$CLAUDE_ENV_FILE"
fi

# Only if they aren't there yet, as this runs each time that the VM wakes up too
made_for=node_modules/.cloud-start
now=$({ node --version && cat package-lock.json; } | sha256sum)
if [ "$(cat "$made_for" 2>/dev/null)" != "$now" ]; then
  log=$(npm ci 2>&1) || {
    echo "Cloud VM: npm ci failed, so run it again before anything else. It said:"
    echo "$log" | tail -20
    exit 0
  }
  echo "$now" >"$made_for"
fi
echo "Cloud VM: $(nproc) cores, Node $(node --version), packages installed."
