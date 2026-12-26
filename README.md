# PostgreSQL Engineering Hub

An independent PostgreSQL engineering platform: discover the ecosystem, learn internals with real captured sessions and interactive visual models, benchmark real workloads, run practical DBA calculators, and explore engineering career paths — all static, no backend.

Live site: `https://rajeshgandi.github.io/pgengineering-hub/`

## Why this exists

Most PostgreSQL content online falls into one of two traps: it's a glossy cartoon ("here's how MVCC works" with boxes and arrows that don't correspond to anything you can actually run), or it's raw and uncontextualized (a benchmark number with no verdict, a tuning parameter with no caveat about when it doesn't apply). Built by a working PostgreSQL database engineer who also teaches the [PostgreSQL Production Labs](https://labs.postgreshelp.com) course, runs a YouTube channel, and speaks at PGConf, this project exists to close that gap — to be the resource its own author wished existed when learning, teaching, and making real engineering decisions.

The animating idea is **engineering honesty**: never assert more than was actually observed, and always say what kind of evidence backs a claim.

- A row-lock-and-VACUUM demonstration isn't a simulated animation — it's a real captured `psql` terminal session, rendered as a time-synchronized two-terminal transcript so the actual chronology (who blocked whom, when) is visible, not implied.
- The WAL lifecycle explainer doesn't pretend a primary's dirty-page write and a standby's replay are one strict chain when they aren't — it calls out which steps are genuinely sequential and which are independent and concurrent.
- Interactive architecture visualizers (PgBouncer pooling, Patroni + etcd failover/quorum, Citus sharding & query routing) are explicitly labeled as **Model simulations** — built to teach system mechanics visually, while linking to StackOps and Production Labs for hands-on terminal execution.
- The Benchmark Lab's numbers come from real 37GB `pg_dump`/`pg_restore` runs, each tagged with what was actually measured versus what wasn't recorded, and each table ends in a plain-English verdict — what to actually conclude — rather than leaving the reader to eyeball a column of seconds.
- The DBA Utilities (`postgresql.conf` calculator, Memory Ceiling & PgBouncer sizer, native `generate_series()` test data generator, Backup/RPO-RTO estimator, and `pg_hba.conf` first-match tester) state every simplification explicitly so nobody mistakes a heuristic for a guarantee.
- Every ecosystem project is reviewed rather than scraped-and-trusted, with "someone checked this" kept strictly separate from "this project is actively maintained" — the two are not the same claim.

Concretely, the Hub is organized around five focused areas that mirror how a PostgreSQL engineer's knowledge grows (without duplicating terminal lab platforms like StackOps):

1. **Ecosystem Explorer** — Living, role-tagged PostgreSQL catalogue enriched weekly from the GitHub API.
2. **Internals & Visual Labs** — Accurate MVCC & WAL internals paired with real captured `psql` sessions plus interactive drag-and-drop architecture visualizers (PgBouncer, Patroni + etcd, Citus).
3. **Benchmark Lab** — Real measured backup & workload experiments with environment disclosures and plain-English verdicts.
4. **DBA Utilities** — Five zero-backend browser utilities for config starting points, OOM/memory budgeting, native `generate_series()` test data, backup/RPO sizing, and `pg_hba.conf` testing.
5. **Careers & Roles** — Interactive 3-circle DBA Evolution Venn map (Core DBA + DBE, `DBA ∩ SRE` DBRE, `DBA ∩ DevOps/Cloud`) backed by 255 real production tickets across 42 days plus O*NET 15-1242.00 occupational data.

The long-term vision is for this to be a *living*, not a static, resource: hosted under a dedicated `pgengineering` GitHub organization, with a weekly scheduled job that pulls fresh stars, forks, releases, and last-activity for every cataloged project directly from the GitHub API — so "is this still maintained?" is answered by current data, not a snapshot that quietly rots. The same discipline that governs the content (label what's real, label what's simplified, never fabricate precision) governs the infrastructure: the refresh either updates honestly or leaves the data alone, never guesses.

## What's here

- `index.html`, `styles.css` — Application shell and `Frost Blueprint` / `Obsidian Navy` (`Blueprint Dual`) design system.
- `app.js` — Hash router, Home, Ecosystem Explorer, Internals & Real Sessions, Benchmark Lab, and slide-out detail drawer.
- `visual_labs.js` — Interactive drag-and-drop visualizers for PgBouncer, Patroni + etcd + HAProxy, and Citus.
- `utilities.js` — Five static DBA calculators and generators (`postgresql.conf`, Memory/PgBouncer, `generate_series()`, Backup/RPO-RTO, `pg_hba.conf` tester).
- `careers_venn.js` — Interactive DBA Evolution Venn Map, 42-Day Roadmap, 10-Step Ticket Method, and O*NET baseline.
- `hub_data.json.bak` — The pristine, hand-maintained source catalogue. **Never edit `hub_data.json` directly** — it's generated.
- `hub_data.json` — Generated by `rebuild_v2.py` from `hub_data.json.bak`, then enriched by `collect_metrics.py` with live GitHub metrics.
- `roles_public.json` — Five-role summary emitted by `rebuild_v2.py`.
- `syllabus_roles.json` — Curated 255-activity DBA evolution & 42-day production syllabus dataset powering the Careers & Roles Venn map.
- `benchmarks.json` — Real 37 GB `pg_dump` / `pg_restore` and physical backup timings, generated by `build_benchmarks.py`.
- `transcripts.json` — Real captured PostgreSQL terminal sessions (row locks, `VACUUM (VERBOSE)`, etc.), hand-authored.
- `.github/workflows/weekly-refresh.yml` — Runs every Monday at `03:17 UTC`: rebuilds the dataset, pulls fresh stars/forks/releases/last-activity from the GitHub API, and commits changes to `main` for GitHub Pages.

## Local development

```bash
python3 rebuild_v2.py          # regenerate hub_data.json / roles_public.json from hub_data.json.bak
python3 build_benchmarks.py    # regenerate benchmarks.json
python3 collect_metrics.py     # pull live GitHub metrics into hub_data.json (set GITHUB_TOKEN to avoid the 60/hour anonymous limit)
python3 -m http.server 8000    # then open http://localhost:8000/
```

## Setting this up on GitHub

1. Create a GitHub organization (or use an existing account) — e.g. `pgengineering`.
2. Create a repo inside it (any name — e.g. `hub`). Push everything in this folder to its `main` branch.
3. Settings → Pages → **Deploy from a branch** → `main` → `/ (root)`. The site goes live at `https://pgengineering.github.io/<repo-name>/`.
4. No extra secrets needed — the weekly workflow uses the automatically-provided `GITHUB_TOKEN`.
5. To change the schedule, edit the `cron` line in `.github/workflows/weekly-refresh.yml` (it's UTC).

## Honesty conventions this project follows

- Every catalogue entry distinguishes **reviewed** (a human checked it, with a date and evidence link) from **maintenance status** (active/legacy/unknown) — these are independent, never collapsed into one field.
- Every metric carries `{value, collectedAt, sourceUrl, collectionMethod}` — `null` until actually collected, never a placeholder number.
- Every interactive module is labeled **Real execution** (a real captured session), **Model simulation** (a deliberately simplified visual model, not the real engine), or **Calculated / Estimated** — never overclaimed.
- Every benchmark number states its environment disclosure (or the fact that hardware/version wasn't recorded) rather than implying it generalizes.
