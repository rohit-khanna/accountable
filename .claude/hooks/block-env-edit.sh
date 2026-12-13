#!/bin/bash
# PreToolUse hook: refuse any edit to a file named .env.
path=$(jq -r '.tool_input.file_path // .tool_input.notebook_path // empty')
if [ "$(basename "$path")" = ".env" ]; then
  echo "Editing .env is not allowed. Ask the user to change it." >&2
  exit 2
fi
exit 0
