/* ═══════════════════════════════════════════════════════════════════════════
   PostgreSQL Engineering Hub — 5 Zero-Backend DBA Utilities
   1) postgresql.conf Starting-Point Calculator (pgtune + ALTER SYSTEM)
   2) Memory Ceiling & PgBouncer Pool Sizer (OOM Risk Analysis)
   3) Native generate_series() Test Data Generator (PostgreSQL Faker)
   4) Backup Window, Storage & RPO/RTO Estimator
   5) pg_hba.conf Rule Builder & First-Match CIDR Tester
   ═══════════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  function esc(s) {
    return (s === null || s === undefined) ? '' : String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function ipToInt(ip) {
    const parts = ip.trim().split('.').map(Number);
    if (parts.length !== 4 || parts.some((n) => isNaN(n) || n < 0 || n > 255)) return null;
    return ((parts[0] << 24) >>> 0) + (parts[1] << 16) + (parts[2] << 8) + parts[3];
  }

  function ipMatchesCidr(ip, cidr) {
    const c = cidr.trim().toLowerCase();
    if (c === 'all' || c === 'samehost' || c === 'samenet') return true;
    const [net, maskStr] = c.split('/');
    const ipInt = ipToInt(ip);
    const netInt = ipToInt(net);
    if (ipInt === null || netInt === null) return false;
    const bits = maskStr === undefined ? 32 : parseInt(maskStr, 10);
    if (isNaN(bits) || bits < 0 || bits > 32) return false;
    const mask = bits === 0 ? 0 : (~0 << (32 - bits)) >>> 0;
    return (ipInt & mask) === (netInt & mask);
  }

  /* ── 1. postgresql.conf CALCULATOR ── */
  function renderPgtune(el) {
    let outMode = 'conf';
    el.innerHTML = `
      <div class="callout warn">
        <b>Heuristic starting point only (not a workload model):</b> <code>work_mem</code> does not account for parallel workers or multiple sorts per query; <code>maintenance_work_mem</code> does not multiply by concurrent autovacuum workers. Validate every change with <code>EXPLAIN ANALYZE</code> and real workload tests.
      </div>
      <div class="card">
        <h3>postgresql.conf Starting-Point Calculator <span class="pill pill-amber">Illustrative Heuristic</span></h3>
        <div class="util-grid" style="margin-top:12px">
          <div class="field"><label>Total RAM (GB)</label><input class="input" id="utRam" type="number" value="32" min="1"></div>
          <div class="field"><label>CPU Cores</label><input class="input" id="utCpu" type="number" value="8" min="1"></div>
          <div class="field"><label>Max Connections</label><input class="input" id="utConn" type="number" value="150" min="10"></div>
          <div class="field"><label>Storage Type</label>
            <select class="select" id="utStor">
              <option value="nvme" selected>NVMe SSD</option>
              <option value="ssd">SATA / EBS SSD</option>
              <option value="san">SAN / Network</option>
              <option value="hdd">HDD (Spinning)</option>
            </select>
          </div>
          <div class="field"><label>Workload</label>
            <select class="select" id="utWl">
              <option value="oltp" selected>Web / OLTP</option>
              <option value="dw">Data Warehouse / Analytics</option>
              <option value="mixed">Mixed OLTP + Reporting</option>
              <option value="desktop">Dev / Desktop</option>
            </select>
          </div>
        </div>
        <div class="toolbar" style="margin-bottom:8px">
          <div class="seg-bar">
            <button type="button" class="seg-btn active" data-fmt="conf">postgresql.conf</button>
            <button type="button" class="seg-btn" data-fmt="sql">ALTER SYSTEM SQL</button>
          </div>
          <button type="button" class="btn btn-sm btn-primary" id="utCopyConf" style="margin-left:auto">Copy Output</button>
        </div>
        <div class="code-block" id="utConfCode"></div>
        <div class="bench-table-wrap" id="utConfTable"></div>
      </div>
    `;

    function update() {
      const ramGb = Math.max(1, parseFloat(el.querySelector('#utRam').value) || 16);
      const cpu = Math.max(1, parseInt(el.querySelector('#utCpu').value, 10) || 4);
      const maxConn = Math.max(10, parseInt(el.querySelector('#utConn').value, 10) || 100);
      const stor = el.querySelector('#utStor').value;
      const wl = el.querySelector('#utWl').value;
      const ramMb = ramGb * 1024;

      const sharedBuffers = wl === 'desktop' ? Math.round(ramMb * 0.125) : Math.min(Math.round(ramMb * 0.25), 16384);
      const effCache = Math.round(ramMb * (wl === 'dw' ? 0.75 : 0.6));
      const maintMem = Math.min(Math.round(ramMb * 0.05), 2048);
      const workMem = Math.max(4, Math.round((ramMb * 0.25) / maxConn));
      const walBuf = Math.min(64, Math.max(4, Math.round(sharedBuffers * 0.03)));
      const maxWal = wl === 'dw' ? 8192 : (wl === 'desktop' ? 1024 : 4096);
      const minWal = Math.round(maxWal / 4);
      const statsTarget = wl === 'dw' ? 500 : (wl === 'desktop' ? 100 : 200);
      const randCost = stor === 'hdd' ? '4.0' : (stor === 'san' ? '1.5' : '1.1');
      const ioConc = stor === 'hdd' ? '2' : (stor === 'san' ? '100' : '200');
      const maxWork = cpu * 2;
      const maxPar = cpu;
      const maxParGather = wl === 'dw' ? Math.min(cpu, 8) : Math.min(Math.max(2, Math.floor(cpu / 2)), 4);

      const rows = [
        ['shared_buffers', `${sharedBuffers}MB`, 'Starting baseline (~25% RAM, capped at 16 GB; validate with pg_buffercache).'],
        ['effective_cache_size', `${effCache}MB`, 'Planner hint for OS + PG cache (not a memory allocation).'],
        ['maintenance_work_mem', `${maintMem}MB`, 'Used by VACUUM, CREATE INDEX, and ALTER TABLE.'],
        ['work_mem', `${workMem}MB`, `Per sort/hash node per query; keep conservative when max_connections=${maxConn}.`],
        ['wal_buffers', `${walBuf}MB`, 'Auto-tuned by Postgres (-1) in most cases; shown for reference.'],
        ['min_wal_size', `${minWal}MB`, 'Prevents excessive WAL file recycling churn.'],
        ['max_wal_size', `${maxWal}MB`, 'Spreads checkpoints further apart on write-heavy workloads.'],
        ['checkpoint_completion_target', '0.9', 'Spreads checkpoint writes smoothly across the checkpoint interval.'],
        ['default_statistics_target', String(statsTarget), 'Higher sample buckets for complex analytical predicates.'],
        ['random_page_cost', randCost, '1.1 for SSD/NVMe random I/O; 4.0 for spinning HDD.'],
        ['effective_io_concurrency', ioConc, 'Concurrent async I/O prefetch depth for bitmap heap scans.'],
        ['max_worker_processes', String(maxWork), 'Total background worker slots (~2x vCPU).'],
        ['max_parallel_workers', String(maxPar), 'Parallel query worker pool (~1x vCPU).'],
        ['max_parallel_workers_per_gather', String(maxParGather), 'Workers recruited by a single parallel plan node.'],
        ['max_connections', String(maxConn), 'Use PgBouncer before pushing this above 200-300.'],
      ];

      const snippet = outMode === 'conf'
        ? `# Rule-of-thumb starting point (${ramGb}GB RAM, ${cpu} CPU, ${stor.toUpperCase()}, ${wl})\n` + rows.map(([k, v]) => `${k} = '${v}'`).join('\n')
        : `-- Run as superuser, then SELECT pg_reload_conf(); (shared_buffers/max_connections require restart)\n` + rows.map(([k, v]) => `ALTER SYSTEM SET ${k} = '${v}';`).join('\n');

      el.querySelector('#utConfCode').textContent = snippet;
      el.querySelector('#utConfTable').innerHTML = `
        <table class="bench-table">
          <thead><tr><th>Parameter</th><th>Suggested Value</th><th>Rationale</th></tr></thead>
          <tbody>${rows.map(([k, v, w]) => `<tr><td><code>${esc(k)}</code></td><td class="mono">${esc(v)}</td><td>${esc(w)}</td></tr>`).join('')}</tbody>
        </table>`;
    }

    el.querySelectorAll('[data-fmt]').forEach((b) => b.addEventListener('click', () => {
      outMode = b.dataset.fmt;
      el.querySelectorAll('[data-fmt]').forEach((x) => x.classList.toggle('active', x.dataset.fmt === outMode));
      update();
    }));
    el.querySelectorAll('input,select').forEach((i) => i.addEventListener('input', update));
    el.querySelector('#utCopyConf').addEventListener('click', (e) => window.PGHub.copyText(el.querySelector('#utConfCode').textContent, e.currentTarget));
    update();
  }

  /* ── 2. MEMORY CEILING & PgBouncer SIZER ── */
  function renderMemSizer(el) {
    el.innerHTML = `
      <div class="card">
        <h3>Memory Ceiling &amp; PgBouncer Pool Sizer <span class="pill pill-cyan">Calculated Model</span></h3>
        <p style="font-size:12.5px;color:var(--text-muted);margin:6px 0 14px">
          Shows worst-case PostgreSQL memory pressure when concurrent queries allocate multiple <code>work_mem</code> buffers simultaneously — the #1 cause of Linux OOM kills.
        </p>
        <div class="util-grid">
          <div class="field"><label>Host RAM (GB)</label><input class="input" id="mRam" type="number" value="32" min="2"></div>
          <div class="field"><label>shared_buffers (GB)</label><input class="input" id="mSb" type="number" value="8" min="1"></div>
          <div class="field"><label>Active PG Backends</label><input class="input" id="mAct" type="number" value="120" min="1"></div>
          <div class="field"><label>work_mem (MB)</label><input class="input" id="mWm" type="number" value="64" min="4"></div>
          <div class="field"><label>Sorts/Hashes per Query</label><input class="input" id="mOps" type="number" value="3" min="1" max="12"></div>
          <div class="field"><label>Autovacuum Workers</label><input class="input" id="mAv" type="number" value="3" min="1" max="16"></div>
          <div class="field"><label>maint_work_mem (MB)</label><input class="input" id="mMwm" type="number" value="1024" min="64"></div>
          <div class="field"><label>App Clients (Front)</label><input class="input" id="mCli" type="number" value="1000" min="10"></div>
        </div>
        <div id="mVerdict"></div>
        <div class="mem-meter" id="mBar"></div>
        <div class="pill-row" id="mLegend" style="margin-bottom:14px"></div>
        <div style="display:flex;justify-content:space-between;align-items:center">
          <b style="font-size:12.5px">Recommended PgBouncer Pool Sizing (<code>pgbouncer.ini</code>)</b>
          <button type="button" class="btn btn-sm" id="mCopy">Copy pgbouncer.ini</button>
        </div>
        <div class="code-block" id="mIni"></div>
      </div>
    `;

    function update() {
      const ram = Math.max(2, parseFloat(el.querySelector('#mRam').value) || 32);
      const sb = Math.max(0.5, parseFloat(el.querySelector('#mSb').value) || 8);
      const act = Math.max(1, parseInt(el.querySelector('#mAct').value, 10) || 100);
      const wm = Math.max(4, parseFloat(el.querySelector('#mWm').value) || 64);
      const ops = Math.max(1, parseInt(el.querySelector('#mOps').value, 10) || 3);
      const av = Math.max(1, parseInt(el.querySelector('#mAv').value, 10) || 3);
      const mwm = Math.max(64, parseFloat(el.querySelector('#mMwm').value) || 1024);
      const cli = Math.max(10, parseInt(el.querySelector('#mCli').value, 10) || 1000);

      const perConnBaseGb = (act * 10) / 1024; // ~10 MB per backend process overhead
      const workMemPeakGb = (act * wm * ops) / 1024;
      const avPeakGb = (av * mwm) / 1024;
      const osReserveGb = Math.max(1.5, ram * 0.12);
      const totalWorstGb = sb + perConnBaseGb + workMemPeakGb + avPeakGb + osReserveGb;
      const pctOfRam = Math.round((totalWorstGb / ram) * 100);

      let cls = 'ok', verdict = 'SAFE HEADROOM';
      if (pctOfRam > 100) { cls = 'err'; verdict = 'HIGH OOM KILL RISK'; }
      else if (pctOfRam > 82) { cls = 'warn'; verdict = 'TIGHT MEMORY CEILING'; }

      el.querySelector('#mVerdict').innerHTML = `
        <div class="callout ${cls}">
          <b>${verdict}: Worst-case peak = ${totalWorstGb.toFixed(1)} GB (${pctOfRam}% of ${ram} GB host RAM).</b>
          ${pctOfRam > 100
            ? `Reduce active PostgreSQL backends with PgBouncer or lower <code>work_mem</code> (currently ${act} backends &times; ${ops} ops &times; ${wm}MB = <b>${workMemPeakGb.toFixed(1)} GB</b> alone).`
            : `Leaves ~${Math.max(0, ram - totalWorstGb).toFixed(1)} GB for OS page cache under worst-case concurrent sorts.`}
        </div>`;

      const scale = Math.max(ram, totalWorstGb);
      const segs = [
        { label: `shared_buffers (${sb.toFixed(1)} GB)`, val: sb, color: 'var(--c-primary)' },
        { label: `work_mem peak (${workMemPeakGb.toFixed(1)} GB)`, val: workMemPeakGb, color: 'var(--c-rose)' },
        { label: `Autovacuum (${avPeakGb.toFixed(1)} GB)`, val: avPeakGb, color: 'var(--c-amber)' },
        { label: `Backend + OS (${(perConnBaseGb + osReserveGb).toFixed(1)} GB)`, val: perConnBaseGb + osReserveGb, color: 'var(--c-cyan)' },
      ];
      el.querySelector('#mBar').innerHTML = segs.map((s) => `<div class="mem-seg" style="width:${(s.val / scale * 100).toFixed(1)}%;background:${s.color}" title="${esc(s.label)}"></div>`).join('');
      el.querySelector('#mLegend').innerHTML = segs.map((s) => `<span class="pill"><span class="dot" style="background:${s.color}"></span>${esc(s.label)}</span>`).join('');

      const safePool = Math.max(20, Math.min(act, Math.floor(((ram * 0.55 - sb - avPeakGb) * 1024) / Math.max(16, wm * ops))));
      el.querySelector('#mIni').textContent = `[pgbouncer]
pool_mode = transaction
max_client_conn = ${Math.max(cli, 200)}
default_pool_size = ${safePool}
reserve_pool_size = ${Math.max(5, Math.round(safePool * 0.2))}
reserve_pool_timeout = 3
server_idle_timeout = 600
max_db_connections = ${Math.round(safePool * 1.25)}
# Multiplexes ${cli} app connections safely onto ~${safePool} PostgreSQL backends`;
    }

    el.querySelectorAll('input').forEach((i) => i.addEventListener('input', update));
    el.querySelector('#mCopy').addEventListener('click', (e) => window.PGHub.copyText(el.querySelector('#mIni').textContent, e.currentTarget));
    update();
  }

  /* ── 3. NATIVE generate_series() TEST DATA GENERATOR ── */
  function renderSeedGen(el) {
    el.innerHTML = `
      <div class="card">
        <h3>Native PostgreSQL Test Data Generator (<code>generate_series()</code>) <span class="pill pill-emerald">Zero-Dependency SQL</span></h3>
        <p style="font-size:12.5px;color:var(--text-muted);margin:6px 0 14px">
          Generate 10k&ndash;10M realistic rows directly inside <code>psql</code> or StackOps in seconds &mdash; no external Faker library or bloated CSV upload required.
        </p>
        <div class="util-grid">
          <div class="field"><label>Schema Preset</label>
            <select class="select" id="sgPreset">
              <option value="orders" selected>E-Commerce Orders (OLTP + Status + JSONB)</option>
              <option value="events">Telemetry Events (Time-Series + Partition-Ready)</option>
              <option value="users">Customer Profiles (Email + Region + Signup)</option>
              <option value="emp">Lock &amp; MVCC Lab Table (emp)</option>
            </select>
          </div>
          <div class="field"><label>Row Count</label>
            <select class="select" id="sgRows">
              <option value="10000">10,000 rows (~1 MB)</option>
              <option value="100000" selected>100,000 rows (~12 MB)</option>
              <option value="1000000">1,000,000 rows (~120 MB)</option>
              <option value="5000000">5,000,000 rows (~600 MB)</option>
              <option value="10000000">10,000,000 rows (~1.2 GB)</option>
            </select>
          </div>
          <div class="field"><label>Table Durability</label>
            <select class="select" id="sgLog">
              <option value="" selected>LOGGED (Standard WAL)</option>
              <option value="UNLOGGED ">UNLOGGED (2-3x Faster Load)</option>
            </select>
          </div>
          <div class="field"><label>Post-Load Extras</label>
            <select class="select" id="sgIdx">
              <option value="both" selected>Create Indexes + ANALYZE</option>
              <option value="analyze">ANALYZE Only (Test Seq Scan First)</option>
              <option value="none">Raw Load Only</option>
            </select>
          </div>
        </div>
        <div style="display:flex;justify-content:space-between;align-items:center">
          <span style="font-size:12px;color:var(--text-muted)">Copy &amp; paste straight into <code>psql</code> or your StackOps lab terminal.</span>
          <button type="button" class="btn btn-sm btn-primary" id="sgCopy">Copy SQL</button>
        </div>
        <div class="code-block" id="sgCode"></div>
      </div>
    `;

    function update() {
      const preset = el.querySelector('#sgPreset').value;
      const rows = parseInt(el.querySelector('#sgRows').value, 10);
      const unlogged = el.querySelector('#sgLog').value;
      const idx = el.querySelector('#sgIdx').value;
      let sql = '';

      if (preset === 'orders') {
        sql = `-- Generate ${rows.toLocaleString()} synthetic OLTP orders natively in PostgreSQL
DROP TABLE IF EXISTS orders_bench;
CREATE ${unlogged}TABLE orders_bench (
  order_id     BIGINT PRIMARY KEY,
  customer_id  INT NOT NULL,
  status       TEXT NOT NULL,
  amount       NUMERIC(10,2) NOT NULL,
  created_at   TIMESTAMPTZ NOT NULL,
  payload      JSONB NOT NULL
);

INSERT INTO orders_bench (order_id, customer_id, status, amount, created_at, payload)
SELECT
  g AS order_id,
  (random() * 50000)::int + 1 AS customer_id,
  (ARRAY['pending','paid','shipped','delivered','cancelled'])[1 + (g % 5)] AS status,
  round((random() * 450 + 5)::numeric, 2) AS amount,
  now() - (random() * interval '365 days') AS created_at,
  jsonb_build_object('channel', (ARRAY['web','ios','android'])[1 + (g % 3)], 'priority', g % 4)
FROM generate_series(1, ${rows}) AS g;`;
        if (idx === 'both') {
          sql += `\n\nCREATE INDEX idx_orders_cust_created ON orders_bench (customer_id, created_at DESC);
CREATE INDEX idx_orders_payload_gin ON orders_bench USING gin (payload);
ANALYZE orders_bench;`;
        } else if (idx === 'analyze') {
          sql += `\n\nANALYZE orders_bench;`;
        }
      } else if (preset === 'events') {
        sql = `-- Generate ${rows.toLocaleString()} time-series telemetry events
DROP TABLE IF EXISTS service_events;
CREATE ${unlogged}TABLE service_events (
  event_id    BIGINT PRIMARY KEY,
  ts          TIMESTAMPTZ NOT NULL,
  service     TEXT NOT NULL,
  latency_ms  INT NOT NULL,
  http_code   SMALLINT NOT NULL
);

INSERT INTO service_events
SELECT
  g,
  now() - ((${rows} - g) * interval '2 seconds'),
  (ARRAY['checkout-api','auth-svc','inventory-db','search-api'])[1 + (g % 4)],
  (10 + (random() * random() * 900))::int,
  CASE WHEN random() < 0.02 THEN 500 WHEN random() < 0.05 THEN 429 ELSE 200 END
FROM generate_series(1, ${rows}) AS g;`;
        if (idx === 'both') sql += `\n\nCREATE INDEX idx_events_ts_brin ON service_events USING brin (ts);\nANALYZE service_events;`;
        else if (idx === 'analyze') sql += `\n\nANALYZE service_events;`;
      } else if (preset === 'users') {
        sql = `-- Generate ${rows.toLocaleString()} customer profiles
DROP TABLE IF EXISTS app_users;
CREATE ${unlogged}TABLE app_users (
  user_id    INT PRIMARY KEY,
  email      TEXT NOT NULL,
  region     TEXT NOT NULL,
  plan       TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL
);

INSERT INTO app_users
SELECT
  g,
  'user_' || g || '_' || substr(md5(g::text), 1, 6) || '@example.com',
  (ARRAY['us-east','us-west','eu-central','ap-south'])[1 + (g % 4)],
  (ARRAY['free','pro','enterprise'])[1 + (CASE WHEN g % 20 = 0 THEN 2 WHEN g % 4 = 0 THEN 1 ELSE 0 END)],
  now() - (random() * interval '730 days')
FROM generate_series(1, ${rows}) AS g;`;
        if (idx === 'both') sql += `\n\nCREATE UNIQUE INDEX idx_users_email ON app_users (email);\nANALYZE app_users;`;
        else if (idx === 'analyze') sql += `\n\nANALYZE app_users;`;
      } else {
        sql = `-- Compact MVCC / Lock / VACUUM (VERBOSE) lab table
DROP TABLE IF EXISTS emp;
CREATE ${unlogged}TABLE emp (id INT PRIMARY KEY, sal INT NOT NULL);
INSERT INTO emp SELECT g, 100 + (g * 10) FROM generate_series(1, ${Math.min(rows, 10000)}) AS g;
ANALYZE emp;`;
      }

      sql += `\n\n-- Quick verification\nSELECT pg_size_pretty(pg_total_relation_size(current_schema() || '.' || '${preset === 'orders' ? 'orders_bench' : preset === 'events' ? 'service_events' : preset === 'users' ? 'app_users' : 'emp'}')) AS total_size;`;
      el.querySelector('#sgCode').textContent = sql;
    }

    el.querySelectorAll('select').forEach((s) => s.addEventListener('change', update));
    el.querySelector('#sgCopy').addEventListener('click', (e) => window.PGHub.copyText(el.querySelector('#sgCode').textContent, e.currentTarget));
    update();
  }

  /* ── 4. BACKUP WINDOW, STORAGE & RPO/RTO ESTIMATOR ── */
  function renderBackupEst(el) {
    el.innerHTML = `
      <div class="callout info">
        <b>Calculated / Estimated model:</b> Uses compression &amp; incremental ratios anchored to our measured 37 GB Benchmark Lab runs. Re-measure on your own storage and CPU before signing an SLA/RTO contract.
      </div>
      <div class="card">
        <h3>Backup Window, Storage &amp; RPO/RTO Estimator <span class="pill pill-cyan">Calculated / Estimated</span></h3>
        <div class="util-grid" style="margin-top:12px">
          <div class="field"><label>Database Size (GB)</label><input class="input" id="bkSize" type="number" value="500" min="1"></div>
          <div class="field"><label>Daily Churn / WAL (%)</label><input class="input" id="bkChurn" type="number" value="4" min="0.5" max="100" step="0.5"></div>
          <div class="field"><label>Retention (Days)</label><input class="input" id="bkRet" type="number" value="30" min="1" max="365"></div>
          <div class="field"><label>Method</label>
            <select class="select" id="bkMethod">
              <option value="pgbackrest" selected>pgBackRest (Weekly Full + Daily Incr + WAL)</option>
              <option value="pgdump_dir">pg_dump Directory (-j 4, gzip:5)</option>
              <option value="pgdump_custom">pg_dump Custom (-Z 5 single file)</option>
              <option value="basebackup">pg_basebackup (Uncompressed tar)</option>
            </select>
          </div>
          <div class="field"><label>Effective Throughput (MB/s)</label><input class="input" id="bkSpeed" type="number" value="220" min="20"></div>
          <div class="field"><label>Target RPO (Minutes)</label><input class="input" id="bkRpo" type="number" value="15" min="0"></div>
        </div>
        <div class="kpi-grid cols-4" id="bkKpis" style="margin-top:10px;margin-bottom:12px"></div>
        <div id="bkVerdict"></div>
      </div>
    `;

    function update() {
      const sizeGb = Math.max(1, parseFloat(el.querySelector('#bkSize').value) || 500);
      const churnPct = Math.max(0.5, parseFloat(el.querySelector('#bkChurn').value) || 4);
      const ret = Math.max(1, parseInt(el.querySelector('#bkRet').value, 10) || 30);
      const method = el.querySelector('#bkMethod').value;
      const speed = Math.max(20, parseFloat(el.querySelector('#bkSpeed').value) || 220);
      const rpoMin = Math.max(0, parseInt(el.querySelector('#bkRpo').value, 10) || 15);

      const compRatio = method === 'basebackup' ? 1.0 : (method === 'pgbackrest' ? 0.35 : 0.25);
      const speedFactor = method === 'pgdump_dir' ? 1.45 : (method === 'pgbackrest' ? 1.3 : 1.0);
      const fullSec = Math.round((sizeGb * 1024) / (speed * speedFactor));
      const fullOutGb = sizeGb * compRatio;

      let totalRepoGb = 0;
      let supportsPitr = false;
      if (method === 'pgbackrest') {
        const weeklyFulls = Math.max(1, Math.ceil(ret / 7));
        const dailyIncrGb = sizeGb * (churnPct / 100) * 0.45;
        const walArchiveGb = sizeGb * (churnPct / 100) * 0.6 * ret;
        totalRepoGb = (weeklyFulls * fullOutGb) + (ret * dailyIncrGb) + walArchiveGb;
        supportsPitr = true;
      } else {
        totalRepoGb = fullOutGb * ret;
        supportsPitr = method === 'basebackup';
      }

      const rpoOk = (rpoMin >= 1440) || supportsPitr;
      el.querySelector('#bkKpis').innerHTML = [
        { val: window.PGHub.fmtDuration(fullSec), badge: 'Est.', label: 'Full Backup Window', sub: `At ~${Math.round(speed * speedFactor)} MB/s effective`, accent: 'var(--c-primary)' },
        { val: `${fullOutGb.toFixed(1)} GB`, badge: `${Math.round(compRatio * 100)}%`, label: 'Single Full Size', sub: 'Compressed footprint', accent: 'var(--c-cyan)' },
        { val: `${totalRepoGb.toFixed(0)} GB`, badge: `${ret}d`, label: 'Estimated Repo Storage', sub: method === 'pgbackrest' ? 'Fulls + Incr + WAL' : `${ret} daily copies`, accent: 'var(--c-amber)' },
        { val: rpoOk ? 'PASS' : 'GAP', badge: `RPO ${rpoMin}m`, label: 'RPO Feasibility', sub: supportsPitr ? 'Supports WAL PITR' : 'Logical dump = snapshot only', accent: rpoOk ? 'var(--c-emerald)' : 'var(--c-rose)' },
      ].map((k) => `
        <div class="kpi" style="--kpi-accent:${k.accent}">
          <div class="kpi-top"><span class="kpi-val">${esc(k.val)}</span><span class="kpi-badge">${esc(k.badge)}</span></div>
          <div class="kpi-label">${esc(k.label)}</div>
          <div class="kpi-sub">${esc(k.sub)}</div>
        </div>
      `).join('');

      el.querySelector('#bkVerdict').innerHTML = rpoOk
        ? `<div class="callout ok"><b>Strategy Fit:</b> ${method === 'pgbackrest' ? 'pgBackRest with continuous WAL archiving meets sub-hour RPO via PITR and keeps 30-day storage compact via incrementals.' : 'This configuration fits your stated RPO target.'}</div>`
        : `<div class="callout err"><b>RPO Warning:</b> Nightly <code>pg_dump</code> alone only provides a 24-hour RPO (no WAL replay). To hit a <b>${rpoMin}-minute RPO</b>, switch to <code>pgBackRest</code> + continuous WAL archiving (or streaming replication for RPO &lt; 1 min).</div>`;
    }

    el.querySelectorAll('input,select').forEach((i) => i.addEventListener('input', update));
    update();
  }

  /* ── 5. pg_hba.conf RULE BUILDER & FIRST-MATCH TESTER ── */
  function renderHbaTester(el) {
    const sampleHba = `# TYPE  DATABASE        USER            ADDRESS                 METHOD
local   all             postgres                                peer
hostssl all             app_ro          10.20.0.0/16            scram-sha-256
hostssl billing         app_rw          10.20.5.0/24            scram-sha-256
host    all             all             10.20.0.0/16            md5
host    all             all             0.0.0.0/0               reject`;

    el.innerHTML = `
      <div class="card">
        <h3><code>pg_hba.conf</code> First-Match Precedence &amp; Security Tester <span class="pill pill-violet">Client-Side Evaluator</span></h3>
        <p style="font-size:12.5px;color:var(--text-muted);margin:6px 0 12px">
          PostgreSQL evaluates <code>pg_hba.conf</code> <b>top-to-bottom and stops at the first matching rule</b>. Test any incoming connection below to see which exact line wins and spot legacy <code>md5</code>, <code>trust</code>, or non-SSL exposures.
        </p>
        <div class="field" style="margin-bottom:12px">
          <label>pg_hba.conf Rules (Editable)</label>
          <textarea class="textarea" id="hbaText" rows="7">${esc(sampleHba)}</textarea>
        </div>
        <div class="util-grid">
          <div class="field"><label>Connection Type</label>
            <select class="select" id="hbaType">
              <option value="hostssl" selected>hostssl (TCP + TLS)</option>
              <option value="host">host (TCP, no TLS)</option>
              <option value="local">local (Unix socket)</option>
            </select>
          </div>
          <div class="field"><label>Database</label><input class="input" id="hbaDb" value="billing"></div>
          <div class="field"><label>User</label><input class="input" id="hbaUser" value="app_rw"></div>
          <div class="field"><label>Client IPv4</label><input class="input" id="hbaIp" value="10.20.5.42"></div>
        </div>
        <div id="hbaResult"></div>
        <div id="hbaWarnings" style="margin-top:10px"></div>
      </div>
    `;

    function matchesList(token, val) {
      const list = token.split(',').map((s) => s.trim());
      return list.includes('all') || list.includes(val);
    }

    function evaluate() {
      const lines = el.querySelector('#hbaText').value.split(/\r?\n/);
      const connType = el.querySelector('#hbaType').value;
      const db = el.querySelector('#hbaDb').value.trim();
      const user = el.querySelector('#hbaUser').value.trim();
      const ip = el.querySelector('#hbaIp').value.trim();

      let winner = null;
      const warnings = [];

      lines.forEach((raw, idx) => {
        const lineNo = idx + 1;
        const clean = raw.replace(/#.*$/, '').trim();
        if (!clean) return;
        const parts = clean.split(/\s+/);
        const type = parts[0];
        let rDb, rUser, rAddr, rMethod;
        if (type === 'local') {
          [rDb, rUser, rMethod] = [parts[1], parts[2], parts[3]];
          rAddr = 'local';
        } else {
          [rDb, rUser, rAddr, rMethod] = [parts[1], parts[2], parts[3], parts[4]];
        }
        if (!rMethod) return;

        if (rMethod === 'trust') warnings.push(`Line ${lineNo}: uses <code>trust</code> (passwordless login) — avoid on network rules.`);
        if (rMethod === 'md5') warnings.push(`Line ${lineNo}: uses legacy <code>md5</code> — upgrade to <code>scram-sha-256</code>.`);
        if (type === 'host' && rAddr === '0.0.0.0/0' && rMethod !== 'reject') warnings.push(`Line ${lineNo}: allows unencrypted <code>host</code> from <code>0.0.0.0/0</code> — prefer <code>hostssl</code> + restricted CIDR.`);

        if (winner) return;
        const typeOk = (type === 'local' && connType === 'local')
          || (type === 'host' && (connType === 'host' || connType === 'hostssl'))
          || (type === 'hostssl' && connType === 'hostssl')
          || (type === 'hostnossl' && connType === 'host');
        if (!typeOk) return;
        if (!matchesList(rDb, db) || !matchesList(rUser, user)) return;
        if (type !== 'local' && !ipMatchesCidr(ip, rAddr)) return;

        winner = { lineNo, raw: clean, type, rDb, rUser, rAddr, rMethod };
      });

      if (winner) {
        const cls = winner.rMethod === 'reject' ? 'err' : (winner.rMethod === 'md5' || winner.rMethod === 'trust' ? 'warn' : 'ok');
        el.querySelector('#hbaResult').innerHTML = `
          <div class="callout ${cls}">
            <b>Matched Line ${winner.lineNo} &rarr; Method: <code>${esc(winner.rMethod)}</code></b><br>
            <code style="display:inline-block;margin-top:5px">${esc(winner.raw)}</code>
          </div>`;
      } else {
        el.querySelector('#hbaResult').innerHTML = `
          <div class="callout err">
            <b>IMPLICIT REJECT (No rule matched):</b> PostgreSQL will fail with <code>FATAL: no pg_hba.conf entry for host "${esc(ip)}", user "${esc(user)}", database "${esc(db)}"</code>.
          </div>`;
      }

      el.querySelector('#hbaWarnings').innerHTML = warnings.length
        ? `<div class="callout warn"><b>Rule Security Audit (${warnings.length}):</b><ul style="margin:6px 0 0 18px;padding:0">${warnings.map((w) => `<li>${w}</li>`).join('')}</ul></div>`
        : '<div class="callout ok"><b>Rule Security Audit:</b> No <code>trust</code>, legacy <code>md5</code>, or wide open non-SSL rules detected.</div>';
    }

    el.querySelectorAll('textarea,input,select').forEach((x) => x.addEventListener('input', evaluate));
    evaluate();
  }

  /* ── MODULE MOUNT ── */
  const TOOLS = [
    { id: 'pgtune', label: 'postgresql.conf Calculator', render: renderPgtune },
    { id: 'memory', label: 'Memory Ceiling & PgBouncer Sizer', render: renderMemSizer },
    { id: 'seed', label: 'generate_series() Test Data', render: renderSeedGen },
    { id: 'backup', label: 'Backup & RPO/RTO Estimator', render: renderBackupEst },
    { id: 'hba', label: 'pg_hba.conf Tester', render: renderHbaTester },
  ];

  window.PGUtilities = {
    mount(container, initialSub) {
      const startId = TOOLS.some((t) => t.id === initialSub) ? initialSub : 'pgtune';
      container.innerHTML = `
        <section class="page-hero">
          <div>
            <div class="eyebrow">Five Zero-Backend Calculators &amp; Builders &middot; Instant Copy</div>
            <h1>PostgreSQL DBA Utilities</h1>
            <p>Practical client-side tools for daily PostgreSQL engineering: configuration baselines, OOM memory budgeting, native <code>generate_series()</code> synthetic data, backup/RPO sizing, and <code>pg_hba.conf</code> precedence testing.</p>
          </div>
        </section>
        <div class="seg-bar" id="utilTabs" style="margin-bottom:16px">
          ${TOOLS.map((t) => `<button type="button" class="seg-btn ${t.id === startId ? 'active' : ''}" data-tool="${t.id}">${esc(t.label)}</button>`).join('')}
        </div>
        <div id="utilStage"></div>
      `;

      function activate(id) {
        const tool = TOOLS.find((t) => t.id === id) || TOOLS[0];
        container.querySelectorAll('#utilTabs .seg-btn').forEach((b) => b.classList.toggle('active', b.dataset.tool === tool.id));
        tool.render(container.querySelector('#utilStage'));
      }

      container.querySelectorAll('#utilTabs .seg-btn').forEach((b) => b.addEventListener('click', () => activate(b.dataset.tool)));
      activate(startId);
    }
  };
})();
