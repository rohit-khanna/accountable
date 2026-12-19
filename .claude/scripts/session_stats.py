"""Print the token savings, token usage and cost of one Claude Code session.

Usage: session_stats.py [session id]. The default is the current session.
"""

import json
import os
import shutil
import sqlite3
import subprocess
import sys
from collections import Counter, defaultdict
from pathlib import Path

CLAUDE_DIR = Path.home() / ".claude"
KINDS = ["input", "cache write 5m", "cache write 1h", "cache read", "output"]

# USD per million tokens, in the order of KINDS, as of 2026-12-19.
# Source: https://platform.claude.com/docs/en/about-claude/pricing
PRICES = {
    "claude-fable-5-2": (8, 10, 16, 0.20, 40),
    "claude-fable-5-1": (10, 12.50, 20, 0.25, 50),
    "claude-opus-5-5": (4, 5, 8, 0.20, 20),
    "claude-opus-5": (5, 6.25, 10, 0.50, 25),
    "claude-opus-4-8": (5, 6.25, 10, 0.50, 25),
    "claude-sonnet-5-5": (2, 2.50, 4, 0.10, 10),
    "claude-sonnet-5": (2, 2.50, 4, 0.20, 10),
    "claude-haiku-5-5": (0.10, 0.125, 0.20, 0.01, 0.50),
}
HAIKU_LONG_PROMPT = 100_000  # Above this, Haiku 5.5 costs five times as much.
WEB_SEARCH_PRICE = 0.01


def read_lines(path):
    for line in path.read_text().splitlines():
        try:
            yield json.loads(line)
        except json.JSONDecodeError:
            continue  # The last line may still be being written.


def read_responses(session_file):
    """Return (model, usage) for each API response, subagents included."""
    folder = session_file.with_suffix("") / "subagents"
    responses = {}
    for path in [session_file, *folder.rglob("agent-*.jsonl")]:
        for entry in read_lines(path):
            message = entry.get("message") or {}
            if entry.get("type") == "assistant" and message.get("usage"):
                # One response is written as several lines that repeat its usage.
                responses[message["id"]] = (message["model"], message["usage"])

    # Compaction calls are recorded apart: the request, then its response.
    for path in folder.rglob("calls.jsonl.record"):
        model = "unknown"
        for entry in read_lines(path):
            call = entry.get("attachment") or {}
            if "sent" in call:
                model = call["sent"]["model"]
            usage = call.get("came", {}).get("usage")
            if usage:
                responses[entry["uuid"]] = (model, usage)
    return list(responses.values())


def count_tokens(usage):
    total_write = usage.get("cache_creation_input_tokens") or 0
    write_1h = (usage.get("cache_creation") or {}).get("ephemeral_1h_input_tokens") or 0
    return (
        usage.get("input_tokens") or 0,
        total_write - write_1h,
        write_1h,
        usage.get("cache_read_input_tokens") or 0,
        usage.get("output_tokens") or 0,
    )


def cost_of(model, usage, tokens):
    """Return the cost in USD, or None if the model's price is not known."""
    if model not in PRICES:
        return None
    cost = sum(n * price for n, price in zip(tokens, PRICES[model])) / 1_000_000
    if model == "claude-haiku-5-5" and sum(tokens[:4]) > HAIKU_LONG_PROMPT:
        cost *= 5
    if usage.get("speed") == "fast":
        cost *= 2
    if usage.get("inference_geo") == "us":
        cost *= 1.1
    searches = (usage.get("server_tool_use") or {}).get("web_search_requests") or 0
    return cost + searches * WEB_SEARCH_PRICE


def snip_report(session_file):
    if not shutil.which("snip"):
        return "Not installed."
    config = subprocess.run(["snip", "config"], capture_output=True, text=True).stdout
    db_path = next(
        line.split(": ", 1)[1]
        for line in config.splitlines()
        if line.startswith("tracking.db_path: ")
    )
    times = [e["timestamp"] for e in read_lines(session_file) if e.get("timestamp")]
    db = sqlite3.connect(f"file:{db_path}?immutable=1", uri=True)
    runs, before, saved = db.execute(
        "SELECT count(*), total(input_tokens), total(saved_tokens) "
        "FROM commands WHERE timestamp BETWEEN datetime(?) AND datetime(?)",
        (min(times), max(times)),
    ).fetchone()
    percent = 100 * saved / before if before else 0
    return (
        f"{saved:,.0f} tokens saved ({percent:.1f}%) over {runs} commands during the "
        "session.\nsnip does not record the session, so commands from other "
        "sessions open at the same time are included."
    )


def caveman_report(session_file):
    plugins = CLAUDE_DIR / "plugins" / "installed_plugins.json"
    installed = json.loads(plugins.read_text())["plugins"] if plugins.exists() else {}
    if "caveman@caveman" not in installed:
        return "Not installed."
    folder = Path(installed["caveman@caveman"][0]["installPath"])
    script = folder / "src" / "hooks" / "caveman-stats.js"
    result = subprocess.run(
        ["node", script, "--session-file", session_file], capture_output=True, text=True
    )
    return (result.stdout or result.stderr).strip()


def usage_report(session_file):
    tokens_by_model = defaultdict(Counter)
    cost_by_model = {}
    for model, usage in read_responses(session_file):
        tokens = count_tokens(usage)
        if not sum(tokens):
            continue  # Messages made by Claude Code itself, such as errors.
        tokens_by_model[model].update(dict(zip(KINDS, tokens)))
        cost = cost_of(model, usage, tokens)
        if cost is not None:
            cost_by_model[model] = cost_by_model.get(model, 0) + cost

    total = sum(tokens_by_model.values(), Counter())
    lines = [f"{kind:<16}{total[kind]:>14,}" for kind in KINDS]
    lines += [f"{'total':<16}{total.total():>14,}", "", "## Cost"]
    for model in tokens_by_model:
        cost = cost_by_model.get(model)
        lines.append(f"{model:<20}{'price unknown' if cost is None else f'${cost:.2f}'}")
    lines.append(f"{'total':<20}${sum(cost_by_model.values()):.2f}")
    lines.append("At API list prices. A Claude subscription is not charged this amount.")
    return "\n".join(lines)


def main():
    session_id = sys.argv[1] if len(sys.argv) > 1 else os.environ.get("CLAUDE_CODE_SESSION_ID")
    session_file = next((CLAUDE_DIR / "projects").glob(f"*/{session_id}.jsonl"), None)
    if not session_file:
        sys.exit(f"No transcript found for session {session_id}.")
    print(f"# Session {session_id}\n")
    print(f"## snip\n{snip_report(session_file)}\n")
    print(f"## caveman\n{caveman_report(session_file)}\n")
    print(f"## Tokens, subagents included\n{usage_report(session_file)}")


main()
