#!/usr/bin/env python3
"""
Enrich hub_data.json's per-project metrics with real values pulled from the
GitHub REST API: stars, forks, last-activity (pushed_at), latest release, and
an approximate contributor count. Every value written carries {value,
collectedAt, sourceUrl, collectionMethod} — nothing is guessed, and a project
whose repo URL isn't on github.com, or whose API call fails, is left alone
(still null, same as today) rather than filled with a fabricated number.

Usage: GITHUB_TOKEN=<token> python3 -I collect_metrics.py
Run with no token for a small local test (unauthenticated GitHub API: 60
requests/hour — fine for a handful of projects, not for all 306). The GitHub
Actions workflow supplies secrets.GITHUB_TOKEN automatically, which raises
the limit to 1,000 requests/hour for calls made from that repo's workflow.
"""
import json
import os
import re
import sys
import time
import urllib.request
import urllib.error
from datetime import datetime, timezone

API = "https://api.github.com"
TOKEN = os.environ.get("GITHUB_TOKEN")
COLLECTED_AT = datetime.now(timezone.utc).strftime("%Y-%m-%d")
METHOD = "github_rest_api_v3"

# Keep this well under the real per-run budget so one run never burns the
# whole hourly quota even if something upstream is slow to retry.
MAX_REQUESTS = int(os.environ.get("MAX_REQUESTS", "900"))
requests_made = 0


def gh_get(path):
    global requests_made, MAX_REQUESTS
    if requests_made >= MAX_REQUESTS:
        return None, None
    req = urllib.request.Request(f"{API}{path}")
    req.add_header("Accept", "application/vnd.github+json")
    req.add_header("User-Agent", "pg-engineering-hub-metrics-collector")
    if TOKEN:
        req.add_header("Authorization", f"Bearer {TOKEN}")
    requests_made += 1
    try:
        with urllib.request.urlopen(req, timeout=15) as resp:
            headers = dict(resp.headers)
            return json.loads(resp.read()), headers
    except urllib.error.HTTPError as e:
        if e.code == 403 and "X-RateLimit-Remaining" in e.headers and e.headers["X-RateLimit-Remaining"] == "0":
            reset = int(e.headers.get("X-RateLimit-Reset", "0"))
            wait = max(0, reset - time.time())
            print(f"  rate limited, would reset in {wait:.0f}s — stopping this run early", file=sys.stderr)
            MAX_REQUESTS = 0  # stop making further calls this run
            return None, None
        return None, None
    except Exception:
        return None, None


def parse_github_repo(url):
    if not url:
        return None
    m = re.match(r"https?://github\.com/([^/]+)/([^/]+?)(?:\.git)?/?$", url.strip())
    if not m:
        return None
    return m.group(1), m.group(2)


def metric(value, source_url):
    return {"value": value, "collectedAt": COLLECTED_AT, "sourceUrl": source_url, "collectionMethod": METHOD}


def contributor_count(owner, repo):
    # Cheap trick: ask for 1 contributor per page and read the "last" page
    # number out of the Link header instead of paginating through everyone.
    _, headers = gh_get(f"/repos/{owner}/{repo}/contributors?per_page=1&anon=true")
    if not headers or "Link" not in headers:
        return None
    m = re.search(r'page=(\d+)>; rel="last"', headers["Link"])
    return int(m.group(1)) if m else None


def collect_for_project(p):
    loc = parse_github_repo(p.get("repo") or p.get("officialUrl"))
    if not loc:
        return 0
    owner, repo = loc
    data, _ = gh_get(f"/repos/{owner}/{repo}")
    if not data or "stargazers_count" not in data:
        return 1
    src = f"{API}/repos/{owner}/{repo}"
    p["metrics"]["stars"] = metric(data["stargazers_count"], src)
    p["metrics"]["forks"] = metric(data["forks_count"], src)
    p["metrics"]["lastActivity"] = metric(data.get("pushed_at"), src)

    release, _ = gh_get(f"/repos/{owner}/{repo}/releases/latest")
    calls = 2
    if release and "tag_name" in release:
        p["metrics"]["latestRelease"] = metric(
            {"tag": release["tag_name"], "publishedAt": release.get("published_at")},
            f"{src}/releases/latest",
        )
    calls += 1

    c = contributor_count(owner, repo)
    if c is not None:
        p["metrics"]["contributors"] = metric(c, f"{src}/contributors")
    return calls


def main():
    path = "hub_data.json"
    hub = json.load(open(path))
    collected, skipped, failed = 0, 0, 0
    for p in hub["projects"]:
        if requests_made >= MAX_REQUESTS:
            print(f"Stopping: hit the {MAX_REQUESTS}-request budget for this run.", file=sys.stderr)
            break
        loc = parse_github_repo(p.get("repo") or p.get("officialUrl"))
        if not loc:
            skipped += 1
            continue
        before = requests_made
        calls = collect_for_project(p)
        if calls == 1 and requests_made == before + 1:
            failed += 1
        else:
            collected += 1
    json.dump(hub, open(path, "w"), indent=1)
    print(json.dumps({
        "projects_updated": collected,
        "skipped_non_github": skipped,
        "api_failures": failed,
        "requests_made": requests_made,
        "authenticated": bool(TOKEN),
    }, indent=2))


if __name__ == "__main__":
    main()
