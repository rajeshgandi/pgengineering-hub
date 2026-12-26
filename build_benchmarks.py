#!/usr/bin/env python3
"""
Structure the user's real pg_dump/pg_restore measurements (37 GB database) into
the per-run schema they specified. Durations and sizes are exactly as supplied;
nothing is invented. Environment metadata (hardware/storage/network/PG version)
was NOT recorded by whoever ran this, so every field stays null with an
explicit note rather than a guess — per the standing "no fabricated precision"
rule for this project.
"""
import json, re

def size_to_bytes(s):
    """Parse a size label like '23G', '651M', '1200M' into bytes (binary units,
    since this is the du -h / pg_dump -v convention). Returns (bytes, raw_label)."""
    if s is None or s.strip() in ('', '-'):
        return None, s
    m = re.match(r'^([\d.]+)\s*([GgMmKk]?)$', s.strip())
    if not m:
        return None, s
    val, unit = float(m.group(1)), m.group(2).upper()
    mult = {'G': 1024**3, 'M': 1024**2, 'K': 1024, '': 1}[unit]
    return int(val * mult), s

DB_LOGICAL_SIZE_LABEL = "37 GB"
PG_VERSION = None  # not recorded
ENV_NOTE = ("Hardware, storage class, network and exact PostgreSQL version were not recorded "
            "when these runs were performed. Treat every duration below as specific to that "
            "one undisclosed environment — do not use these numbers to predict performance on "
            "different hardware without re-measuring.")

logical_rows = [
    # format, options, duration_s, size_label
    ('plain', '-', 161, '23G'),
    ('tar', '-', 239, '23G'),
    ('custom', 'default', 187, None),
    ('custom', 'Z 0', 167, '24G'),
    ('custom', 'Z 5', 184, '651M'),
    ('custom', 'Z 9', 257, '632M'),
    ('custom', 'lz4:5', 161, '1200M'),
    ('custom', 'gzip:5', 188, '651M'),
    ('directory', 'j 0', 187, '650M'),
    ('directory', 'j 2', 125, '650M'),
    ('directory', 'j 4', 120, '650M'),
]

physical_rows = [
    # format, options, duration_s, size_label, note
    ('plain', '-', 165, '37.1G', None),
    ('tar', '-', 161, '37.1G', None),
    ('zip', '9', 2816, '1989M', 'approx. 48 minutes'),
    ('incremental (1)', '-', 212, '1229M', None),
    ('incremental (2)', '-', 207, '1229M', None),
    ('incremental (3)', '-', 211, '1229M', None),
    ('combine', '-', 162, None, 'combines incremental backups into a full backup'),
    ('restore', '-', None, None, 'duration not recorded for this step — shown as not measured rather than a true zero'),
    ('restore + recover', '-', 17, None, 'restore plus recovery/replay step'),
]

NOT_A_BACKUP_FORMAT = {'combine', 'restore', 'restore + recover'}  # operations, not comparable backup format options

def make_run(kind, idx, fmt, options, duration_s, size_label, note=None):
    out_bytes, raw = size_to_bytes(size_label)
    db_bytes, _ = size_to_bytes("37G")
    throughput = None
    basis = None
    if duration_s and duration_s > 0 and fmt not in NOT_A_BACKUP_FORMAT:
        throughput = round(db_bytes / duration_s)
        basis = "source database size / duration — a derived figure, not independently measured"
    return {
        'id': f'{kind}-{idx:02d}',
        'title': f'37 GB database — {kind} backup, format={fmt}' + (f', options={options}' if options and options != '-' else ''),
        'status': 'measured',
        'classification': 'measured',  # a real run was performed once; not repeated under controlled conditions
        'database': {
            'logical_size_label': DB_LOGICAL_SIZE_LABEL,
            'logical_size_bytes': db_bytes,
            'postgresql_version': PG_VERSION
        },
        'configuration': {
            'format': fmt,
            'options': options if options != '-' else None,
            'comparable_backup_format': fmt not in NOT_A_BACKUP_FORMAT,
        },
        'results': {
            'duration_seconds': duration_s,
            'output_size_label': raw,
            'output_size_bytes': out_bytes,
            'throughput_bytes_per_second': throughput,
            'throughput_basis': basis
        },
        'environment': {
            'hardware': None, 'storage': None, 'network': None, 'note': ENV_NOTE
        },
        'source': {
            'methodology': 'measured (single run, as reported by the project owner)',
            'collected_at': '2026-12-06',
            'note': note
        }
    }

logical_runs = [make_run('logical', i, fmt, opt, dur, size) for i, (fmt, opt, dur, size) in enumerate(logical_rows, 1)]
physical_runs = [make_run('physical', i, fmt, opt, dur, size, note) for i, (fmt, opt, dur, size, note) in enumerate(physical_rows, 1)]

out = {
    'experiment': {
        'title': 'PostgreSQL pg_dump / pg_restore and physical backup timing — 37 GB database',
        'database_logical_size_label': DB_LOGICAL_SIZE_LABEL,
        'environment_note': ENV_NOTE,
        'collected_at': '2026-12-06',
    },
    'logical_backup_runs': logical_runs,
    'physical_backup_runs': physical_runs
}

json.dump(out, open('benchmarks.json', 'w'), indent=1)
print(json.dumps({'logical_runs': len(logical_runs), 'physical_runs': len(physical_runs)}, indent=2))
