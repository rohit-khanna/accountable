#!/bin/bash
# Stop hook: run the quick checks when Claude finishes a turn.
# On failure, block the stop once and send the output back to Claude.
# If Claude is already continuing because of this hook, let it stop,
# so that the hook can never loop.
input=$(cat)
if [ "$(echo "$input" | jq -r '.stop_hook_active')" = "true" ]; then
  exit 0
fi

cd "$CLAUDE_PROJECT_DIR" || exit 0
if output=$(npm run check:quick 2>&1); then
  exit 0
fi

{
  echo "npm run check:quick failed. Please fix what it found. Its output:"
  echo "$output"
} >&2
exit 2
