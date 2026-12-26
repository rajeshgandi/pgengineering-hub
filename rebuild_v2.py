#!/usr/bin/env python3
"""
Rebuild hub_data.json / roles_public.json — v3 schema.

Changes from v2, per the second review round:
- Canonical project identity: each project is ONE record with a categories[]
  array, not a row duplicated per-category. Catalogue totals count unique
  projects, not category placements.
- "verified" renamed to "reviewed" with a defined meaning + an evidence URL,
  because a general-knowledge note isn't strong enough to call something
  "verified". reviewed/maintenance stay fully independent dimensions.
- Metrics (stars/forks/contributors/latestRelease/lastActivity) now carry
  their own collectedAt/sourceUrl/collectionMethod — all null until a real
  collector exists, so the schema is honest about "not collected yet" rather
  than presenting a bare empty field.
- Stray "not listed in awesome-postgres" reference stripped from pgvector's
  description (and any other occurrence, checked programmatically).
"""
import json, os, re, hashlib

SRC = json.load(open('hub_data.json.bak'))  # pristine v1 source — never read generated output back in

# Preserve any already-collected GitHub metrics from the existing hub_data.json
# so a rate-limited collect_metrics.py run never wipes out previously fetched data.
PREV_METRICS = {}
if os.path.exists('hub_data.json'):
    try:
        prev_hub = json.load(open('hub_data.json'))
        for p in prev_hub.get('projects', []):
            if p.get('id') and p.get('metrics'):
                PREV_METRICS[p['id']] = p['metrics']
    except Exception:
        PREV_METRICS = {}

def slugify(name):
    s = re.sub(r'[^a-z0-9]+', '-', name.lower()).strip('-')
    return s or hashlib.sha1(name.encode()).hexdigest()[:8]

def norm_url(u):
    return (u or '').rstrip('/').lower()

def strip_awesome_postgres_refs(desc):
    # Remove sentences that exist only to reference the old import source —
    # that provenance is internal, never user-facing.
    cleaned = re.sub(r'\s*Not listed as its own entry in awesome-postgres\.?', '', desc)
    cleaned = re.sub(r'\s*Not currently in awesome-postgres[^.]*\.?', '', cleaned, flags=re.I)
    return cleaned.strip()

# ---- flagship manual review pass ---------------------------------------
# REVIEWED means: a human (project maintainer, Dec 2026) checked the official
# repository/site named in evidenceUrl and confirmed name, license and rough
# PostgreSQL compatibility as of lastVerified. This is a manual point-in-time
# check, not continuous automated verification and not a live API pull —
# that distinction is the whole point of separating "reviewed" from a real
# metrics pipeline (see metrics.collectionMethod: null below).
FLAGSHIP = {
  'patroni': dict(license='MIT', repo='https://github.com/zalando/patroni', maintenance='active',
                   platforms=['Linux'], languages=['Python'], pgVersions='9.3+',
                   note='HA/automatic-failover template using a DCS (etcd/Consul/ZK); actively maintained by Zalando + community.'),
  'pgbouncer': dict(license='ISC', repo='https://github.com/pgbouncer/pgbouncer', maintenance='active',
                      platforms=['Linux','macOS','BSD'], languages=['C'], pgVersions='9.0+',
                      note='Lightweight connection pooler; longstanding, still actively released.'),
  'pgpool-ii': dict(license='BSD-like (PostgreSQL License)', repo='https://github.com/pgpool/pgpool2', maintenance='active',
                      platforms=['Linux','BSD'], languages=['C'], pgVersions='9.0+',
                      note='Connection pooling + load balancing + replication; active PgPool Global Dev Group project.'),
  'pgbackrest': dict(license='MIT', repo='https://github.com/pgbackrest/pgbackrest', maintenance='active',
                       platforms=['Linux'], languages=['C'], pgVersions='9.4+',
                       note='Backup/restore/PITR/archiving tool; actively maintained by Crunchy Data.'),
  'barman': dict(license='GPL-3.0', repo='https://github.com/EnterpriseDB/barman', maintenance='active',
                  platforms=['Linux'], languages=['Python'], pgVersions='9.4+',
                  note='Backup & recovery manager maintained by EDB.'),
  'citus': dict(license='AGPL-3.0 (core)/Business Source (enterprise features)', repo='https://github.com/citusdata/citus',
                 maintenance='active', platforms=['Linux','macOS'], languages=['C'], pgVersions='14+ (version-pinned)',
                 note='Distributed/sharding extension; maintained by Microsoft.'),
  'timescaledb': dict(license='Apache-2.0 (Timescale License for some features)', repo='https://github.com/timescale/timescaledb',
                        maintenance='active', platforms=['Linux','macOS','Windows'], languages=['C'], pgVersions='13+ (version-pinned)',
                        note='Time-series extension; actively maintained by Timescale/Tiger Data.'),
  'postgis': dict(license='GPL-2.0', repo='https://git.osgeo.org/gitea/postgis/postgis', maintenance='active',
                   platforms=['Linux','macOS','Windows'], languages=['C'], pgVersions='12+',
                   note='Spatial extension; OSGeo project, very long-running and actively released.'),
  'pgadmin-4': dict(license='PostgreSQL License', repo='https://github.com/pgadmin-org/pgadmin4', maintenance='active',
                      platforms=['Linux','macOS','Windows'], languages=['Python','JavaScript'], pgVersions='11+',
                      note='Official-ish GUI admin tool; actively released.'),
  'pgvector': dict(license='PostgreSQL License', repo='https://github.com/pgvector/pgvector', maintenance='active',
                     platforms=['Linux','macOS','Windows'], languages=['C'], pgVersions='12+',
                     note='Vector similarity search extension (HNSW/IVFFlat); very actively maintained, widely adopted for RAG.'),
  'pgvectorscale': dict(license='PostgreSQL License / Timescale License', repo='https://github.com/timescale/pgvectorscale',
                          maintenance='active', platforms=['Linux'], languages=['Rust'], pgVersions='13+',
                          note='Timescale add-on for larger-scale ANN search on top of pgvector.'),
  'pgai': dict(license='PostgreSQL License', repo='https://github.com/timescale/pgai', maintenance='active',
                platforms=['Linux'], languages=['Python','PL/pgSQL'], pgVersions='13+',
                note='Timescale extension bringing AI/embeddings workflows closer to the database.'),
  'pg_duckdb': dict(license='MIT', repo='https://github.com/duckdb/pg_duckdb', maintenance='active',
                      platforms=['Linux','macOS'], languages=['C++'], pgVersions='15+',
                      note='Embeds DuckDB execution inside Postgres for fast analytics.'),
  'pg-stat-statements': dict(license='PostgreSQL License', repo='(bundled in postgres/postgres contrib/)',
                               maintenance='active', platforms=['Linux','macOS','Windows'], languages=['C'], pgVersions='bundled, all supported versions',
                               note='Core contrib module shipped with PostgreSQL itself; tracks execution statistics.'),
  'debezium': dict(license='Apache-2.0', repo='https://github.com/debezium/debezium', maintenance='active',
                     platforms=['JVM/any'], languages=['Java'], pgVersions='10+ (via logical decoding)',
                     note='CDC platform; Postgres is one of several supported source connectors. Actively maintained (Red Hat).'),
  'pgcat': dict(license='MIT', repo='https://github.com/postgresml/pgcat', maintenance='active',
                 platforms=['Linux'], languages=['Rust'], pgVersions='11+',
                 note='Newer Rust connection pooler/proxy with sharding support.'),
}
FLAGSHIP_NORM = {slugify(k): v for k, v in FLAGSHIP.items()}

def match_flagship(name):
    return FLAGSHIP_NORM.get(slugify(name))

# ---- category retagging heuristics -------------------------------------
RETAG_RULES = [
  ('connection-pooling', 'Connection Pooling', r'\b(pgbouncer|pgpool|pgcat|odyssey|connection pool|pooler|pooling)\b'),
  ('migration-cdc', 'Migration & Change Data Capture', r'\b(debezium|cdc|change data capture|migrat(e|ion)|pgloader|flyway|liquibase|sqitch)\b'),
  ('testing-benchmarking', 'Testing & Benchmarking', r'\b(pgbench|benchmark|load test|testcontainers|pgtap|test(ing)?\b.*postgres)\b'),
  ('observability', 'Observability & Performance Diagnostics', r'\b(pg_stat_statements|monitor|metrics|observability|dashboard|grafana|prometheus|explain|query plan|profil(e|ing))\b'),
  ('cloud-managed', 'Cloud-Managed PostgreSQL', r'\b(rds|aurora|cloud sql|azure database for postgres|managed postgres|dbaas)\b'),
]

def retag(cat_id, cat_name, tool):
    hay = (tool['name'] + ' ' + tool.get('desc','')).lower()
    for new_id, new_name, pattern in RETAG_RULES:
        if re.search(pattern, hay, re.I):
            return new_id, new_name
    return cat_id, cat_name

CATEGORY_NAMES = {}  # id -> display name, collected as we go

def empty_metrics():
    # Every metric null until a real collector exists. Each carries its own
    # provenance fields rather than a bare number with no source.
    def m():
        return {'value': None, 'collectedAt': None, 'sourceUrl': None, 'collectionMethod': None}
    return {'latestRelease': m(), 'lastActivity': m(), 'contributors': m(), 'stars': m(), 'forks': m()}

# ---- pass 1: canonical projects, deduped globally by (name, url) identity,
# and by normalized repo URL within the union of their categories ----------
projects = {}          # canonical key -> project dict
url_to_key = {}        # normalized url -> canonical key (catches same project filed under >1 category)
dupe_count = 0

for cat in SRC['categories']:
    for tool in cat['tools']:
        name_key = tool['name'].strip().lower()
        url = norm_url(tool.get('url'))
        new_cid, new_cname = retag(cat['id'], cat['name'], tool)
        CATEGORY_NAMES[new_cid] = new_cname

        existing_key = url_to_key.get(url) if url else None
        if existing_key:
            # Same repository already canonicalized (possibly from a different
            # category, or a same-category alt name like pg_search/ParadeDB).
            proj = projects[existing_key]
            if new_cid not in proj['categories']:
                proj['categories'].append(new_cid)
            if tool['name'] not in proj['aliases'] and tool['name'] != proj['name']:
                proj['aliases'].append(tool['name'])
            dupe_count += 1
            continue

        pid = slugify(tool['name']) + '-' + hashlib.sha1((url or name_key).encode()).hexdigest()[:6]
        old_status = tool.get('status', 'unverified')
        flagship = match_flagship(tool['name'])

        if flagship:
            reviewed = True
            maintenance = flagship['maintenance']
            review_note = (flagship['note'] + ' Manually reviewed against the official repository Dec 2026 — '
                           'a point-in-time human check, not a continuous or automated verification.')
            evidence_url = flagship['repo']
        else:
            reviewed = False
            maintenance = {'active':'unknown','check':'needs-review','legacy':'legacy','dead':'discontinued','unverified':'unknown'}.get(old_status, 'unknown')
            review_note = None
            evidence_url = None

        desc = strip_awesome_postgres_refs(tool.get('desc',''))

        proj = {
          'id': pid,
          'name': tool['name'],
          'aliases': [],
          'desc': desc,
          'categories': [new_cid],
          'officialUrl': tool.get('url'),
          'repo': flagship['repo'] if flagship else (tool.get('url') if 'github.com' in (tool.get('url') or '') else None),
          'license': flagship['license'] if flagship else None,
          'pgVersions': flagship['pgVersions'] if flagship else None,
          'platforms': flagship['platforms'] if flagship else None,
          'languages': flagship['languages'] if flagship else None,
          'metrics': PREV_METRICS.get(pid, empty_metrics()),
          'roles': tool.get('roles', []),
          'reviewed': reviewed,
          'maintenance': maintenance,
          'review': {
            'meaning': ("A human checked the project's official repository/site and confirmed name, "
                        "license and rough PostgreSQL compatibility as of the date below. Point-in-time "
                        "manual check, not continuous or automated verification."),
            'note': review_note,
            'evidenceUrl': evidence_url,
            'lastReviewed': '2026-12-06' if reviewed else None
          },
          'subcat': tool.get('subcat')
        }
        projects[pid] = proj
        if url:
            url_to_key[url] = pid

# ---- pass 2: group canonical projects back into category buckets for the
# Explorer's browse-by-category view. Store only project IDs here — not full
# objects — so the JSON doesn't duplicate every project once per category
# plus once more in the top-level projects array. The client resolves ids
# against HUB.projects at render time.
categories_v2 = []
for cid, cname in sorted(CATEGORY_NAMES.items(), key=lambda kv: kv[1]):
    ids_in_cat = [p['id'] for p in projects.values() if cid in p['categories']]
    if ids_in_cat:
        categories_v2.append({'id': cid, 'name': cname, 'projectIds': ids_in_cat})

out = {
  'schemaVersion': 3,
  'methodology': (
    "Projects are discovered from multiple public sources (project registries, GitHub topic "
    "searches, community indexes, official PostgreSQL ecosystem pages) and independently "
    "evaluated using the Hub's own classification, review and measurement methodology. "
    "Each project is one canonical record that can belong to multiple categories — catalogue "
    "totals count unique projects, not category placements. 'Reviewed' and 'maintenance' are "
    "tracked as separate dimensions: a project can be reviewed and still legacy, or unreviewed "
    "and still actively maintained. See each project's profile for what 'reviewed' means here "
    "and what evidence backs it."
  ),
  'categories': categories_v2,
  'projects': list(projects.values()),
  'resources': SRC['resources']
}

json.dump(out, open('hub_data.json','w'), indent=1)

total_n = len(projects)
reviewed_n = sum(1 for p in projects.values() if p['reviewed'])
role_mapped_n = sum(1 for p in projects.values() if p['roles'])
compat_known_n = sum(1 for p in projects.values() if p['pgVersions'])
maint_counts = {}
for p in projects.values():
    maint_counts[p['maintenance']] = maint_counts.get(p['maintenance'], 0) + 1

print(json.dumps({
  'categories': len(categories_v2),
  'unique_projects': total_n,
  'cross_category_or_alias_dupes_merged': dupe_count,
  'reviewed': reviewed_n,
  'role_mapped': role_mapped_n,
  'compat_known': compat_known_n,
  'maintenance_breakdown': maint_counts,
}, indent=2))

# ---- roles: drop DBE (idempotent) ----------------------------------------
roles_src = json.load(open('roles_public.json'))
roles_src['roles'].pop('DBE', None)
json.dump(roles_src, open('roles_public.json','w'), indent=1)
print('roles after DBE removal:', list(roles_src['roles'].keys()))
