#!/usr/bin/env python3
"""
CHANGELOG.md auto-generator -- EPIC-82 / #16
Triggered when a sprint epic closes. Fetches all merged PRs, groups them by
sprint label, and writes/updates CHANGELOG.md in Keep a Changelog format.

Usage (via GitHub Actions):
  GH_TOKEN=<token> python3 .github/scripts/update_changelog.py

Environment:
  GH_TOKEN     -- GitHub token with repo read + contents write access
  GITHUB_REPOSITORY -- owner/repo (set automatically by Actions)
"""

import json
import os
import re
import subprocess
from collections import defaultdict
from datetime import date

REPO = os.environ.get("GITHUB_REPOSITORY", "lcurtis4/InventoryApp")

# -- Fetch helpers --------------------------------------------------------------

def gh(*args):
    """Run a gh CLI command and return parsed JSON."""
    result = subprocess.run(
        ["gh", *args],
        capture_output=True, text=True, check=True
    )
    return json.loads(result.stdout)


def fetch_merged_prs():
    """Return all merged PRs for the repo, newest first."""
    prs = gh(
        "pr", "list",
        "--repo", REPO,
        "--state", "merged",
        "--limit", "200",
        "--json", "number,title,mergedAt,labels,body",
    )
    return sorted(prs, key=lambda p: p["mergedAt"] or "", reverse=True)


# -- Sprint / Epic detection ----------------------------------------------------

_SPRINT_LABEL_RE = re.compile(r"sprint[-:\s]*(\d+)", re.IGNORECASE)


def sprint_key(pr):
    """Return (sprint_label, order_int) from PR labels, falling back to ('Other', 999)."""
    for lbl in pr.get("labels", []):
        name = lbl.get("name", "")
        m = _SPRINT_LABEL_RE.search(name)
        if m:
            return f"Sprint {int(m.group(1))}", int(m.group(1))
    # No sprint label found -- group under 'Other' at the bottom of the changelog.
    return "Other", 999


def categorize_pr(pr):
    """Return a (category, display_title) for a PR based on its title/labels."""
    title = pr["title"]
    labels = {lbl["name"] for lbl in pr.get("labels", [])}

    if any(l.startswith("type:bug") or l == "bug" for l in labels):
        cat = "Bug Fixes"
    elif any(l in ("type:chore", "chore") for l in labels):
        cat = "Chores"
    elif any(l in ("type:feature", "feature", "epic") for l in labels):
        cat = "Features"
    else:
        cat = "Changes"

    return cat, title


# -- CHANGELOG builder ----------------------------------------------------------

HEADER = """\
# Changelog

All notable changes to **YGO Scanner** are documented here.
Format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

"""

def build_changelog(prs):
    # Group PRs by sprint
    sprints = defaultdict(lambda: defaultdict(list))  # sprint_label -> category -> [pr]
    sprint_order = {}

    for pr in prs:
        label, order = sprint_key(pr)
        cat, title = categorize_pr(pr)
        sprints[label][cat].append((pr["number"], title, pr["mergedAt"][:10] if pr["mergedAt"] else ""))
        sprint_order[label] = order

    # Sort sprints newest first (highest sprint number first)
    sorted_sprints = sorted(sprint_order.keys(), key=lambda k: sprint_order[k], reverse=True)

    lines = [HEADER]
    for sprint in sorted_sprints:
        cats = sprints[sprint]
        # Determine date range for this sprint
        all_dates = [item[2] for items in cats.values() for item in items if item[2]]
        date_range = f"{min(all_dates)} - {max(all_dates)}" if all_dates else ""
        lines.append(f"## [{sprint}] -- {date_range}\n")

        cat_order = ["Features", "Bug Fixes", "Chores", "Changes"]
        for cat in cat_order:
            if cat not in cats:
                continue
            lines.append(f"### {cat}\n")
            # `_` discards the unused merge-date field kept in the tuple for
            # date-range calculation above.
            for num, title, _ in sorted(cats[cat], key=lambda x: x[0], reverse=True):
                lines.append(f"- #{num} -- {title}")
            lines.append("")
        lines.append("")

    lines.append(f"---\n*Auto-generated on {date.today().isoformat()} by `.github/scripts/update_changelog.py`.*\n")
    return "\n".join(lines)


# -- Main -----------------------------------------------------------------------

def main():
    print("Fetching merged PRs...")
    prs = fetch_merged_prs()
    print(f"  {len(prs)} merged PRs found.")

    changelog = build_changelog(prs)

    out_path = os.path.join(os.environ.get("GITHUB_WORKSPACE", "."), "CHANGELOG.md")
    with open(out_path, "w") as f:
        f.write(changelog)
    print(f"Written: {out_path}")


if __name__ == "__main__":
    main()
