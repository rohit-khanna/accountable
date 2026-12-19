"""PreToolUse hook for the reviewer subagent: allow only Bash commands that read.

Exit code 2 blocks the command and sends the message back to the subagent.
"""

import json
import re
import shlex
import sys

COMMANDS = set("cat cd cut diff echo grep head ls nl pwd tail tr wc".split())
GIT_COMMANDS = set(
    "blame cat-file describe diff grep log ls-files ls-tree merge-base "
    "rev-list rev-parse shortlog show status".split()
)
QUOTED = re.compile(r"""'[^']*'|"(?:\\.|[^"\\])*"|\\.""")
SAFE_REDIRECT = re.compile(r"2>&1|[12&]?>\s*/dev/null(?=[\s;|&]|$)")
# Redirects, expansions, subshells, brace lists and unclosed quotes.
UNSAFE = re.compile(r"""[<>$`()'"]|\{[^}]*,""")


def block(reason):
    print(
        f"Blocked: {reason}. The reviewer only runs commands that read, on one line: "
        f"{', '.join(sorted(COMMANDS))}, and git {', '.join(sorted(GIT_COMMANDS))}. "
        "Use the Read tool to read part of a file.",
        file=sys.stderr,
    )
    sys.exit(2)


def check_git(args):
    if args[:1] == ["--no-pager"]:
        args = args[1:]
    if not args or args[0] not in GIT_COMMANDS:
        block(f"git {args[0] if args else ''} is not on the list")
    for arg in args[1:]:
        # --output writes a file. git grep -O opens the files in another program.
        opens_pager = args[0] == "grep" and re.match(r"-[^-]*O", arg)
        if arg.startswith(("--ou", "--op")) or opens_pager:
            block(f"{arg} can write a file or run a program")


command = json.load(sys.stdin)["tool_input"]["command"].strip()
if "\n" in command:
    block("the command has more than one line")

for quoted in QUOTED.findall(command):
    if quoted.startswith('"') and re.search(r"\$\(|`", quoted):
        block("command substitution is not allowed, use single quotes for a pattern")

# Hide quoted text, keeping its length, so only real shell syntax is checked.
mask = QUOTED.sub(lambda match: "Q" * len(match.group()), command)
for match in SAFE_REDIRECT.finditer(mask):
    start, end = match.span()
    blank = " " * (end - start)
    mask = mask[:start] + blank + mask[end:]
    command = command[:start] + blank + command[end:]

if UNSAFE.search(mask):
    block("redirects, variables, subshells and brace lists are not allowed")

for part in re.finditer(r"[^;|&]+", mask):
    words = shlex.split(command[part.start() : part.end()])
    if not words:
        continue
    if words[0] == "git":
        check_git(words[1:])
    elif words[0] not in COMMANDS:
        block(f"{words[0]} is not on the list")
