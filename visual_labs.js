/* ═══════════════════════════════════════════════════════════════════════════
   PostgreSQL Engineering Hub — Guided Animated SVG Architecture Visual Labs
   1) PgBouncer Connection Pooling (Session vs Transaction vs Statement)
   2) Patroni + etcd + HAProxy Failover, Fencing & Quorum
   3) Citus Horizontal Sharding & Query Router
   All explicitly labeled as Model Simulations, with 1-2-3 guided walkthroughs,
   live coaching banners, always-visible Reset buttons, AND drag-and-drop.
   ═══════════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  function esc(s) {
    return (s === null || s === undefined) ? '' : String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function makeDraggable(el, payload, onClickFallback) {
    el.setAttribute('draggable', 'true');
    el.addEventListener('dragstart', (e) => {
      e.dataTransfer.setData('text/plain', JSON.stringify(payload));
      e.dataTransfer.effectAllowed = 'copy';
    });
    if (onClickFallback) el.addEventListener('click', () => onClickFallback(payload));
  }

  function makeDropZone(el, onDrop) {
    el.classList.add('drop-target');
    el.addEventListener('dragover', (e) => { e.preventDefault(); el.classList.add('drag-over'); });
    el.addEventListener('dragleave', () => el.classList.remove('drag-over'));
    el.addEventListener('drop', (e) => {
      e.preventDefault();
      el.classList.remove('drag-over');
      try {
        const data = JSON.parse(e.dataTransfer.getData('text/plain'));
        onDrop(data);
      } catch (_) {}
    });
  }

  /* ═════════════════════════════════════════════════════════════════════════
     LAB 1: PgBouncer Animated SVG Connection Pooling Walkthrough
     ═════════════════════════════════════════════════════════════════════════ */
  function mountPgBouncer(root) {
    const POOL_SIZE = 3;
    let step = 0;
    let mode = 'session';
    let clients = [
      { id: 1, label: 'App #1 (Idle)', state: 'free', backend: null },
      { id: 2, label: 'App #2 (Idle)', state: 'free', backend: null },
      { id: 3, label: 'App #3 (Idle)', state: 'free', backend: null },
      { id: 4, label: 'App #4 (Ready)', state: 'free', backend: null },
      { id: 5, label: 'App #5 (Ready)', state: 'free', backend: null },
      { id: 6, label: 'App #6 (Ready)', state: 'free', backend: null },
    ];
    let backends = [null, null, null];
    let coach = {
      cls: '',
      text: 'Start with Step 1 to see why 6 normal application connections easily starve a 3-backend PostgreSQL pool in Session mode.',
      nextStep: 1,
      nextLabel: 'Run Step 1: Session Bottleneck',
    };

    function applyStep(n) {
      step = n;
      if (n === 0) {
        mode = 'session';
        clients = [
          { id: 1, label: 'App #1 (Ready)', state: 'free', backend: null },
          { id: 2, label: 'App #2 (Ready)', state: 'free', backend: null },
          { id: 3, label: 'App #3 (Ready)', state: 'free', backend: null },
          { id: 4, label: 'App #4 (Ready)', state: 'free', backend: null },
          { id: 5, label: 'App #5 (Ready)', state: 'free', backend: null },
          { id: 6, label: 'App #6 (Ready)', state: 'free', backend: null },
        ];
        backends = [null, null, null];
        coach = {
          cls: '',
          text: 'Lab reset. All 3 PostgreSQL server backends are FREE. Click Step 1 (or drag any client token onto the diagram) to begin.',
          nextStep: 1,
          nextLabel: 'Step 1: Session Bottleneck',
        };
      } else if (n === 1) {
        mode = 'session';
        clients = [
          { id: 1, label: 'App #1 (Idle!)', state: 'pinned', backend: 0 },
          { id: 2, label: 'App #2 (Idle!)', state: 'pinned', backend: 1 },
          { id: 3, label: 'App #3 (Idle!)', state: 'pinned', backend: 2 },
          { id: 4, label: 'App #4 (OLTP)', state: 'queued', backend: null },
          { id: 5, label: 'App #5 (OLTP)', state: 'queued', backend: null },
          { id: 6, label: 'App #6 (OLTP)', state: 'queued', backend: null },
        ];
        backends = [1, 2, 3];
        coach = {
          cls: 'warn',
          text: 'Why Apps #4-#6 are BLOCKED: In Session mode, Apps #1-#3 finished their query and went idle, yet they keep pinning all 3 PostgreSQL backends until they disconnect!',
          nextStep: 2,
          nextLabel: 'Step 2: Fix With Transaction Mode',
        };
      } else if (n === 2) {
        mode = 'transaction';
        clients = [
          { id: 1, label: 'App #1 (Idle)', state: 'parked', backend: null },
          { id: 2, label: 'App #2 (Idle)', state: 'parked', backend: null },
          { id: 3, label: 'App #3 (Idle)', state: 'parked', backend: null },
          { id: 4, label: 'App #4 (OLTP)', state: 'active', backend: 0 },
          { id: 5, label: 'App #5 (OLTP)', state: 'active', backend: 1 },
          { id: 6, label: 'App #6 (OLTP)', state: 'active', backend: 2 },
        ];
        backends = [4, 5, 6];
        coach = {
          cls: 'ok',
          text: 'Queue drained instantly! In Transaction mode, idle Apps #1-#3 stay parked in PgBouncer consuming 0 PostgreSQL backends, while active Apps #4-#6 flow straight into the 3 backends.',
          nextStep: 3,
          nextLabel: 'Step 3: Test SET / PREPARE Pitfall',
        };
      } else if (n === 3) {
        mode = 'transaction';
        clients = [
          { id: 1, label: 'App #1 (Idle)', state: 'parked', backend: null },
          { id: 2, label: 'App #2 (Idle)', state: 'parked', backend: null },
          { id: 3, label: 'App #3 (SET/PREPARE)', state: 'error', backend: null },
          { id: 4, label: 'App #4 (OLTP)', state: 'active', backend: 0 },
          { id: 5, label: 'App #5 (OLTP)', state: 'active', backend: 1 },
          { id: 6, label: 'App #6 (OLTP)', state: 'active', backend: 2 },
        ];
        backends = [4, 5, 6];
        coach = {
          cls: 'err',
          text: 'Transaction Pooling Pitfall: App #3 ran session-scoped SET / LISTEN / unnamed PREPARE. Because its next transaction can land on a different PG backend, session state breaks! (Protocol-level prepared statements require PgBouncer 1.21+ max_prepared_statements.)',
          nextStep: 4,
          nextLabel: 'Step 4: COMMIT & Return Backends',
        };
      } else if (n === 4) {
        mode = 'transaction';
        clients = [
          { id: 1, label: 'App #1 (Idle)', state: 'parked', backend: null },
          { id: 2, label: 'App #2 (Idle)', state: 'parked', backend: null },
          { id: 3, label: 'App #3 (Idle)', state: 'parked', backend: null },
          { id: 4, label: 'App #4 (Committed)', state: 'parked', backend: null },
          { id: 5, label: 'App #5 (Committed)', state: 'parked', backend: null },
          { id: 6, label: 'App #6 (Committed)', state: 'parked', backend: null },
        ];
        backends = [null, null, null];
        coach = {
          cls: 'ok',
          text: 'On COMMIT, PgBouncer immediately returns all 3 PostgreSQL backends to FREE — ready for the next burst of hundreds of app connections.',
          nextStep: 0,
          nextLabel: 'Restart Walkthrough',
        };
      }
      render();
    }

    function handleCustomDrop(kind) {
      if (kind === 'prepare') {
        if (mode === 'session') {
          clients[2] = { id: 3, label: 'App #3 (SET/PREPARE)', state: 'active', backend: 2 };
          backends[2] = 3;
          coach = { cls: 'ok', text: 'In Session mode, SET / PREPARE works safely because App #3 stays pinned to PG PID 10403 for its entire session.', nextStep: 2, nextLabel: 'Compare With Transaction Mode' };
        } else {
          applyStep(3);
          return;
        }
      } else if (kind === 'idle') {
        if (mode === 'session') { applyStep(1); return; }
        clients[0] = { id: 1, label: 'App #1 (Idle)', state: 'parked', backend: null };
        coach = { cls: 'ok', text: 'Dropped Idle client into Transaction mode: parked safely inside PgBouncer without consuming a PostgreSQL backend!', nextStep: 2, nextLabel: 'Run Active OLTP Burst' };
      } else if (kind === 'oltp') {
        applyStep(mode === 'session' ? 1 : 2);
        return;
      }
      render();
    }

    function stateColor(st) {
      if (st === 'active') return 'var(--c-primary)';
      if (st === 'pinned') return 'var(--c-amber)';
      if (st === 'queued' || st === 'error') return 'var(--c-rose)';
      if (st === 'parked') return 'var(--c-emerald)';
      return 'var(--text-dim)';
    }

    function render() {
      const queuedN = clients.filter((c) => c.state === 'queued').length;
      const busyN = backends.filter((b) => b !== null).length;

      const svgClients = clients.map((c, idx) => {
        const y = 26 + idx * 47;
        const col = stateColor(c.state);
        const lineClass = c.state === 'active' ? 'svg-flow' : (c.state === 'pinned' ? 'svg-flow-slow' : '');
        const dash = (c.state === 'queued' || c.state === 'error') ? 'stroke-dasharray="4 4"' : (c.state === 'parked' ? 'stroke-dasharray="2 5"' : '');
        const tag = c.state === 'active' ? 'ACTIVE' : c.state === 'pinned' ? 'PINNED' : c.state === 'queued' ? 'WAIT' : c.state === 'error' ? 'ERROR' : c.state === 'parked' ? '0 PG' : 'IDLE';
        return `
          <line x1="218" y1="${y + 18}" x2="366" y2="160" stroke="${col}" stroke-width="${c.state === 'active' || c.state === 'pinned' ? 2.4 : 1.5}" stroke-opacity="${c.state === 'free' ? 0.28 : 0.85}" class="${lineClass}" ${dash}/>
          <rect x="18" y="${y}" width="200" height="36" rx="8" fill="var(--surface-2)" stroke="${col}" stroke-width="${c.state === 'free' ? 1.2 : 2}"/>
          <text x="30" y="${y + 22}" fill="var(--text)" font-size="12" font-weight="700" font-family="Inter,sans-serif">${esc(c.label)}</text>
          <rect x="158" y="${y + 8}" width="52" height="20" rx="5" fill="${col}" fill-opacity="0.16"/>
          <text x="184" y="${y + 22}" text-anchor="middle" fill="${col}" font-size="9.5" font-weight="800" font-family="JetBrains Mono,monospace">${tag}</text>
        `;
      }).join('');

      const svgBackends = backends.map((cid, idx) => {
        const y = 52 + idx * 82;
        const cl = clients.find((x) => x.id === cid);
        const col = !cl ? 'var(--c-emerald)' : (cl.state === 'pinned' ? 'var(--c-amber)' : 'var(--c-primary)');
        const lineClass = cl ? (cl.state === 'pinned' ? 'svg-flow-slow' : 'svg-flow') : '';
        return `
          <line x1="594" y1="160" x2="718" y2="${y + 28}" stroke="${col}" stroke-width="${cl ? 2.8 : 1.5}" stroke-opacity="${cl ? 0.9 : 0.3}" class="${lineClass}"/>
          <rect x="718" y="${y}" width="222" height="56" rx="10" fill="var(--surface-2)" stroke="${col}" stroke-width="${cl ? 2.2 : 1.4}"/>
          <text x="732" y="${y + 22}" fill="var(--text)" font-size="12.5" font-weight="800" font-family="JetBrains Mono,monospace">PG Backend #${idx + 1} (PID ${10401 + idx})</text>
          <text x="732" y="${y + 42}" fill="${col}" font-size="11.5" font-weight="700" font-family="Inter,sans-serif">${cl ? (cl.state === 'pinned' ? `Held IDLE by App #${cl.id}!` : `Running Txn: App #${cl.id}`) : 'FREE — Ready for next txn'}</text>
        `;
      }).join('');

      root.innerHTML = `
        <div class="card">
          <h3>1. PgBouncer Connection Pooling Visualizer <span class="pill pill-amber">Model simulation</span> <span class="pill pill-primary">Guided 4-Step Lab</span></h3>
          <p style="font-size:12.5px;color:var(--text-muted);margin:6px 0 12px">
            Follow Steps 1&ndash;4 to visually see how PgBouncer multiplexes many app connections onto a small PostgreSQL backend pool, and why <code>transaction</code> mode beats <code>session</code> mode for OLTP.
          </p>

          <div class="sim-story-bar">
            <div class="sim-steps">
              <button type="button" class="step-pill ${step === 1 ? 'active' : ''}" data-s="1"><span class="step-n">1</span>Session Bottleneck</button>
              <button type="button" class="step-pill ${step === 2 ? 'active' : ''}" data-s="2"><span class="step-n">2</span>Switch to Transaction</button>
              <button type="button" class="step-pill ${step === 3 ? 'active' : ''}" data-s="3"><span class="step-n">3</span>SET / PREPARE Pitfall</button>
              <button type="button" class="step-pill ${step === 4 ? 'active' : ''}" data-s="4"><span class="step-n">4</span>COMMIT &amp; Drain</button>
            </div>
            <button type="button" class="btn btn-sm" id="pgbResetBtn">Reset Lab</button>
          </div>

          <div class="sim-palette" id="pgbDragBar">
            <span class="sim-palette-label">Bonus Drag Onto Diagram:</span>
            <span class="drag-token" data-k="oltp" style="--tok-color:var(--c-primary);--tok-bg:var(--c-primary-bg);--tok-bd:var(--c-primary-bd)">+ Active OLTP Burst</span>
            <span class="drag-token" data-k="idle" style="--tok-color:var(--c-emerald);--tok-bg:var(--c-emerald-bg);--tok-bd:var(--c-emerald-bd)">+ Idle App Conn</span>
            <span class="drag-token" data-k="prepare" style="--tok-color:var(--c-rose);--tok-bg:var(--c-rose-bg);--tok-bd:var(--c-rose-bd)">+ SET / PREPARE Query</span>
          </div>

          <div class="sim-svg-wrap" id="pgbSvgDrop">
            <svg viewBox="0 0 960 322" role="img" aria-label="PgBouncer connection pooling animated flow diagram">
              <text x="18" y="16" fill="var(--text-muted)" font-size="10.5" font-weight="800" font-family="JetBrains Mono,monospace">APP CLIENTS (6)</text>
              <text x="366" y="42" fill="var(--text-muted)" font-size="10.5" font-weight="800" font-family="JetBrains Mono,monospace">CONNECTION POOLER</text>
              <text x="718" y="34" fill="var(--text-muted)" font-size="10.5" font-weight="800" font-family="JetBrains Mono,monospace">POSTGRESQL SERVER (default_pool_size=3)</text>

              ${svgClients}
              ${svgBackends}

              <rect x="366" y="54" width="228" height="212" rx="14" fill="var(--surface)" stroke="var(--c-primary)" stroke-width="2.4"/>
              <rect x="366" y="54" width="228" height="36" rx="14" fill="var(--c-primary)" fill-opacity="0.12"/>
              <text x="480" y="77" text-anchor="middle" fill="var(--c-primary)" font-size="14" font-weight="800" font-family="Inter,sans-serif">PgBouncer (:6432)</text>

              <rect x="384" y="106" width="192" height="34" rx="8" fill="var(--surface-2)" stroke="var(--border)"/>
              <text x="396" y="127" fill="var(--text-muted)" font-size="11" font-weight="700" font-family="Inter,sans-serif">Mode:</text>
              <text x="564" y="127" text-anchor="end" fill="var(--c-primary)" font-size="12" font-weight="800" font-family="JetBrains Mono,monospace">${mode}</text>

              <rect x="384" y="150" width="192" height="34" rx="8" fill="${queuedN > 0 ? 'var(--c-rose-bg)' : 'var(--surface-2)'}" stroke="${queuedN > 0 ? 'var(--c-rose-bd)' : 'var(--border)'}"/>
              <text x="396" y="171" fill="var(--text-muted)" font-size="11" font-weight="700" font-family="Inter,sans-serif">Wait Queue:</text>
              <text x="564" y="171" text-anchor="end" fill="${queuedN > 0 ? 'var(--c-rose)' : 'var(--c-emerald)'}" font-size="12" font-weight="800" font-family="JetBrains Mono,monospace">${queuedN} waiting</text>

              <rect x="384" y="194" width="192" height="34" rx="8" fill="var(--surface-2)" stroke="var(--border)"/>
              <text x="396" y="215" fill="var(--text-muted)" font-size="11" font-weight="700" font-family="Inter,sans-serif">PG Pool Used:</text>
              <text x="564" y="215" text-anchor="end" fill="var(--text)" font-size="12" font-weight="800" font-family="JetBrains Mono,monospace">${busyN} / ${POOL_SIZE}</text>

              <text x="480" y="251" text-anchor="middle" fill="var(--text-dim)" font-size="10" font-family="JetBrains Mono,monospace">DROP CLIENT TOKENS HERE</text>
            </svg>
          </div>

          <div class="sim-coach ${coach.cls}">
            <span><b>What just happened:</b> ${esc(coach.text)}</span>
            <button type="button" class="btn btn-sm btn-primary" id="pgbNextBtn">${esc(coach.nextLabel)} &rarr;</button>
          </div>
        </div>
      `;

      root.querySelectorAll('[data-s]').forEach((b) => b.addEventListener('click', () => applyStep(Number(b.dataset.s))));
      root.querySelector('#pgbResetBtn').addEventListener('click', () => applyStep(0));
      root.querySelector('#pgbNextBtn').addEventListener('click', () => applyStep(coach.nextStep));
      root.querySelectorAll('#pgbDragBar .drag-token').forEach((tok) => {
        makeDraggable(tok, { k: tok.dataset.k }, (d) => handleCustomDrop(d.k));
      });
      makeDropZone(root.querySelector('#pgbSvgDrop'), (d) => handleCustomDrop(d.k));
    }

    render();
  }

  /* ═════════════════════════════════════════════════════════════════════════
     LAB 2: Patroni + etcd + HAProxy Animated SVG Topology Walkthrough
     ═════════════════════════════════════════════════════════════════════════ */
  function mountPatroni(root) {
    let step = 0;
    let tl = 1;
    let nodes = [
      { id: 0, name: 'pg-node-1', role: 'PRIMARY', state: 'up', lsn: 4200, tl: 1 },
      { id: 1, name: 'pg-node-2', role: 'STANDBY', state: 'up', lsn: 4200, tl: 1 },
      { id: 2, name: 'pg-node-3', role: 'STANDBY', state: 'up', lsn: 4180, tl: 1 },
    ];
    let etcd = [true, true, true];
    let coach = {
      cls: 'ok',
      text: 'Healthy HA cluster: HAProxy :5000 routes writes to pg-node-1 (PRIMARY), which streams WAL to pg-node-2 & pg-node-3 and renews its Leader Key in 3-node etcd. Click Step 1 to simulate a primary crash!',
      nextStep: 1,
      nextLabel: 'Step 1: Kill Primary',
    };

    function applyStep(n) {
      step = n;
      if (n === 0) {
        tl = 1;
        nodes = [
          { id: 0, name: 'pg-node-1', role: 'PRIMARY', state: 'up', lsn: 4200, tl: 1 },
          { id: 1, name: 'pg-node-2', role: 'STANDBY', state: 'up', lsn: 4200, tl: 1 },
          { id: 2, name: 'pg-node-3', role: 'STANDBY', state: 'up', lsn: 4180, tl: 1 },
        ];
        etcd = [true, true, true];
        coach = {
          cls: 'ok',
          text: 'Cluster reset to clean Timeline 1 baseline (pg-node-1 PRIMARY, 3/3 etcd quorum healthy).',
          nextStep: 1,
          nextLabel: 'Step 1: Kill Primary',
        };
      } else if (n === 1) {
        tl = 2;
        etcd = [true, true, true];
        nodes = [
          { id: 0, name: 'pg-node-1', role: 'CRASHED', state: 'down', lsn: 4200, tl: 1 },
          { id: 1, name: 'pg-node-2', role: 'PRIMARY', state: 'up', lsn: 4240, tl: 2 },
          { id: 2, name: 'pg-node-3', role: 'STANDBY', state: 'up', lsn: 4240, tl: 2 },
        ];
        coach = {
          cls: 'ok',
          text: 'Auto-Failover Complete: pg-node-1 crashed -> etcd Leader Key TTL expired -> Patroni compared WAL LSNs and promoted pg-node-2 (LSN 4200 > 4180) on Timeline 2 -> HAProxy :5000 flipped writes automatically to pg-node-2!',
          nextStep: 2,
          nextLabel: 'Step 2: Split-Brain Partition',
        };
      } else if (n === 2) {
        tl = 3;
        etcd = [true, true, true];
        nodes = [
          { id: 0, name: 'pg-node-1', role: 'CRASHED', state: 'down', lsn: 4200, tl: 1 },
          { id: 1, name: 'pg-node-2', role: 'FENCED (R/O)', state: 'partitioned', lsn: 4240, tl: 2 },
          { id: 2, name: 'pg-node-3', role: 'PRIMARY', state: 'up', lsn: 4280, tl: 3 },
        ];
        coach = {
          cls: 'warn',
          text: 'Split-Brain Prevented (Fencing): pg-node-2 lost network to etcd. Before its lease expires, Patroni forces pg-node-2 into READ-ONLY so two primaries can NEVER accept writes simultaneously, while pg-node-3 takes over on Timeline 3.',
          nextStep: 3,
          nextLabel: 'Step 3: Lose etcd Quorum',
        };
      } else if (n === 3) {
        etcd = [true, false, false];
        nodes = [
          { id: 0, name: 'pg-node-1', role: 'CRASHED', state: 'down', lsn: 4200, tl: 1 },
          { id: 1, name: 'pg-node-2', role: 'FENCED (R/O)', state: 'partitioned', lsn: 4240, tl: 2 },
          { id: 2, name: 'pg-node-3', role: 'NO QUORUM (R/O)', state: 'ro', lsn: 4280, tl: 3 },
        ];
        coach = {
          cls: 'err',
          text: 'Quorum Lost (1/3 etcd alive): Raft consensus requires majority (2 of 3). Patroni immediately demotes pg-node-3 to READ-ONLY and HAProxy :5000 stops writes — prioritizing data safety over unsafe writes.',
          nextStep: 4,
          nextLabel: 'Step 4: Heal + pg_rewind',
        };
      } else if (n === 4) {
        etcd = [true, true, true];
        nodes = [
          { id: 0, name: 'pg-node-1', role: 'STANDBY (rewound)', state: 'up', lsn: 4300, tl: tl },
          { id: 1, name: 'pg-node-2', role: 'STANDBY (rewound)', state: 'up', lsn: 4300, tl: tl },
          { id: 2, name: 'pg-node-3', role: 'PRIMARY', state: 'up', lsn: 4300, tl: tl },
        ];
        coach = {
          cls: 'ok',
          text: 'Cluster Healed: 3/3 etcd restored -> pg-node-3 resumes PRIMARY -> Patroni automatically runs pg_rewind on diverged pg-node-1 & pg-node-2 so they rejoin as healthy streaming standbys without a full pg_basebackup!',
          nextStep: 0,
          nextLabel: 'Reset to Timeline 1',
        };
      }
      render();
    }

    function render() {
      const priIdx = nodes.findIndex((n) => n.role === 'PRIMARY' && n.state === 'up');
      const qCount = etcd.filter(Boolean).length;
      const nodeY = [46, 146, 246];

      const rwLine = priIdx !== -1
        ? `<path d="M 230 130 C 285 130, 290 ${nodeY[priIdx] + 34}, 346 ${nodeY[priIdx] + 34}" fill="none" stroke="var(--c-emerald)" stroke-width="3.2" class="svg-flow"/>
           <text x="288" y="${nodeY[priIdx] + 24}" text-anchor="middle" fill="var(--c-emerald)" font-size="10" font-weight="800" font-family="JetBrains Mono,monospace">:5000 R/W</text>`
        : `<line x1="230" y1="130" x2="340" y2="130" stroke="var(--c-rose)" stroke-width="2" stroke-dasharray="4 4"/>
           <text x="285" y="122" text-anchor="middle" fill="var(--c-rose)" font-size="9.5" font-weight="800" font-family="JetBrains Mono,monospace">WRITES HALTED</text>`;

      const roLines = nodes.map((n, i) => {
        if (n.state === 'up' && i !== priIdx) {
          return `<path d="M 230 220 C 280 220, 295 ${nodeY[i] + 44}, 346 ${nodeY[i] + 44}" fill="none" stroke="var(--c-primary)" stroke-width="1.6" stroke-opacity="0.65" class="svg-flow-slow"/>`;
        }
        return '';
      }).join('');

      const leaseLine = priIdx !== -1 && qCount >= 2
        ? `<path d="M 616 ${nodeY[priIdx] + 34} C 665 ${nodeY[priIdx] + 34}, 675 180, 728 180" fill="none" stroke="var(--c-violet)" stroke-width="2.4" class="svg-flow"/>
           <text x="672" y="${nodeY[priIdx] + 22}" text-anchor="middle" fill="var(--c-violet)" font-size="9.5" font-weight="800" font-family="JetBrains Mono,monospace">Leader Lease</text>`
        : `<line x1="616" y1="180" x2="728" y2="180" stroke="var(--c-rose)" stroke-width="2" stroke-dasharray="4 4"/>
           <text x="672" y="170" text-anchor="middle" fill="var(--c-rose)" font-size="9.5" font-weight="800" font-family="JetBrains Mono,monospace">NO LEASE</text>`;

      const pgBoxes = nodes.map((n, i) => {
        const y = nodeY[i];
        const col = n.role === 'PRIMARY' ? 'var(--c-emerald)' : n.state === 'down' ? 'var(--c-rose)' : n.state === 'partitioned' ? 'var(--c-amber)' : n.state === 'ro' ? 'var(--c-rose)' : 'var(--c-primary)';
        return `
          <rect x="346" y="${y}" width="270" height="68" rx="11" fill="var(--surface-2)" stroke="${col}" stroke-width="${n.role === 'PRIMARY' ? 2.6 : 1.6}" stroke-dasharray="${n.state === 'down' ? '5 4' : ''}" opacity="${n.state === 'down' ? 0.55 : 1}"/>
          <text x="360" y="${y + 24}" fill="var(--text)" font-size="13" font-weight="800" font-family="JetBrains Mono,monospace">${n.name}</text>
          <rect x="492" y="${y + 9}" width="114" height="22" rx="6" fill="${col}" fill-opacity="0.16"/>
          <text x="549" y="${y + 24}" text-anchor="middle" fill="${col}" font-size="9.5" font-weight="800" font-family="JetBrains Mono,monospace">${esc(n.role)}</text>
          <text x="360" y="${y + 50}" fill="var(--text-muted)" font-size="11" font-family="JetBrains Mono,monospace">WAL LSN: ${n.lsn}  ·  Timeline: ${n.tl}</text>
        `;
      }).join('');

      const etcdBoxes = etcd.map((up, i) => {
        const y = 76 + i * 74;
        const col = up ? 'var(--c-violet)' : 'var(--c-rose)';
        return `
          <rect x="742" y="${y}" width="184" height="52" rx="9" fill="var(--surface-2)" stroke="${col}" stroke-width="${up ? 1.8 : 1.4}" stroke-dasharray="${up ? '' : '4 4'}" opacity="${up ? 1 : 0.45}"/>
          <text x="756" y="${y + 22}" fill="var(--text)" font-size="12" font-weight="800" font-family="JetBrains Mono,monospace">etcd-${i + 1}</text>
          <text x="756" y="${y + 40}" fill="${col}" font-size="10.5" font-weight="700" font-family="Inter,sans-serif">${up ? 'Raft Peer Healthy' : 'Unreachable / Down'}</text>
        `;
      }).join('');

      root.innerHTML = `
        <div class="card">
          <h3>2. Patroni + etcd + HAProxy Failover &amp; Quorum Visualizer <span class="pill pill-amber">Model simulation</span> <span class="pill pill-cyan">Guided 4-Step Lab</span></h3>
          <p style="font-size:12.5px;color:var(--text-muted);margin:6px 0 12px">
            Watch live traffic arrows, Leader Key leases, and Raft quorum as you step through a primary crash, split-brain network partition, etcd quorum loss, and <code>pg_rewind</code> recovery.
          </p>

          <div class="sim-story-bar">
            <div class="sim-steps">
              <button type="button" class="step-pill ${step === 1 ? 'active' : ''}" data-ps="1"><span class="step-n">1</span>Kill Primary</button>
              <button type="button" class="step-pill ${step === 2 ? 'active' : ''}" data-ps="2"><span class="step-n">2</span>Split-Brain Partition</button>
              <button type="button" class="step-pill ${step === 3 ? 'active' : ''}" data-ps="3"><span class="step-n">3</span>Lose etcd Quorum</button>
              <button type="button" class="step-pill ${step === 4 ? 'active' : ''}" data-ps="4"><span class="step-n">4</span>Heal + pg_rewind</button>
            </div>
            <button type="button" class="btn btn-sm" id="patResetBtn">Reset Cluster</button>
          </div>

          <div class="sim-palette" id="patDragBar">
            <span class="sim-palette-label">Bonus Drag Fault Onto Cluster:</span>
            <span class="drag-token" data-ps="1" style="--tok-color:var(--c-rose);--tok-bg:var(--c-rose-bg);--tok-bd:var(--c-rose-bd)">Crash Primary</span>
            <span class="drag-token" data-ps="2" style="--tok-color:var(--c-amber);--tok-bg:var(--c-amber-bg);--tok-bd:var(--c-amber-bd)">Cut Network</span>
            <span class="drag-token" data-ps="3" style="--tok-color:var(--c-violet);--tok-bg:var(--c-violet-bg);--tok-bd:var(--c-violet-bd)">Kill 2 etcd Nodes</span>
            <span class="drag-token" data-ps="4" style="--tok-color:var(--c-emerald);--tok-bg:var(--c-emerald-bg);--tok-bd:var(--c-emerald-bd)">Run pg_rewind &amp; Heal</span>
          </div>

          <div class="sim-svg-wrap" id="patSvgDrop">
            <svg viewBox="0 0 960 342" role="img" aria-label="Patroni, etcd, and HAProxy failover topology diagram">
              <text x="20" y="26" fill="var(--text-muted)" font-size="10.5" font-weight="800" font-family="JetBrains Mono,monospace">TRAFFIC ENTRY</text>
              <text x="346" y="26" fill="var(--text-muted)" font-size="10.5" font-weight="800" font-family="JetBrains Mono,monospace">POSTGRESQL + PATRONI CLUSTER (TL ${tl})</text>
              <text x="728" y="26" fill="var(--text-muted)" font-size="10.5" font-weight="800" font-family="JetBrains Mono,monospace">DCS QUORUM (${qCount}/3)</text>

              ${rwLine}
              ${roLines}
              ${leaseLine}

              <!-- HAProxy Box -->
              <rect x="20" y="76" width="210" height="196" rx="13" fill="var(--surface-2)" stroke="var(--c-primary)" stroke-width="2"/>
              <text x="125" y="102" text-anchor="middle" fill="var(--c-primary)" font-size="14" font-weight="800" font-family="Inter,sans-serif">HAProxy Router</text>
              <rect x="34" y="116" width="182" height="46" rx="8" fill="${priIdx !== -1 ? 'var(--c-emerald-bg)' : 'var(--c-rose-bg)'}" stroke="${priIdx !== -1 ? 'var(--c-emerald-bd)' : 'var(--c-rose-bd)'}"/>
              <text x="46" y="135" fill="var(--text)" font-size="11.5" font-weight="800" font-family="JetBrains Mono,monospace">:5000 (Read/Write)</text>
              <text x="46" y="152" fill="${priIdx !== -1 ? 'var(--c-emerald)' : 'var(--c-rose)'}" font-size="11" font-weight="700" font-family="Inter,sans-serif">${priIdx !== -1 ? `-> ${nodes[priIdx].name}` : 'Blocked (No Quorum)'}</text>

              <rect x="34" y="176" width="182" height="46" rx="8" fill="var(--surface)" stroke="var(--border)"/>
              <text x="46" y="195" fill="var(--text)" font-size="11.5" font-weight="800" font-family="JetBrains Mono,monospace">:5001 (Read-Only)</text>
              <text x="46" y="212" fill="var(--c-primary)" font-size="11" font-weight="700" font-family="Inter,sans-serif">Healthy Standbys</text>
              <text x="125" y="254" text-anchor="middle" fill="var(--text-dim)" font-size="10" font-family="JetBrains Mono,monospace">Polls :8008/primary</text>

              ${pgBoxes}

              <!-- etcd Box -->
              <rect x="728" y="46" width="212" height="268" rx="13" fill="var(--surface)" stroke="${qCount >= 2 ? 'var(--c-violet-bd)' : 'var(--c-rose)'}" stroke-width="2"/>
              <text x="834" y="66" text-anchor="middle" fill="${qCount >= 2 ? 'var(--c-violet)' : 'var(--c-rose)'}" font-size="11.5" font-weight="800" font-family="JetBrains Mono,monospace">etcd Consensus (${qCount >= 2 ? 'QUORUM OK' : 'QUORUM LOST'})</text>
              ${etcdBoxes}
            </svg>
          </div>

          <div class="sim-coach ${coach.cls}">
            <span><b>What just happened:</b> ${esc(coach.text)}</span>
            <button type="button" class="btn btn-sm btn-primary" id="patNextBtn">${esc(coach.nextLabel)} &rarr;</button>
          </div>
        </div>
      `;

      root.querySelectorAll('[data-ps]').forEach((b) => {
        if (b.classList.contains('drag-token')) makeDraggable(b, { s: Number(b.dataset.ps) }, (d) => applyStep(d.s));
        else b.addEventListener('click', () => applyStep(Number(b.dataset.ps)));
      });
      root.querySelector('#patResetBtn').addEventListener('click', () => applyStep(0));
      root.querySelector('#patNextBtn').addEventListener('click', () => applyStep(coach.nextStep));
      makeDropZone(root.querySelector('#patSvgDrop'), (d) => applyStep(d.s));
    }

    render();
  }

  /* ═════════════════════════════════════════════════════════════════════════
     LAB 3: Citus Animated SVG Sharding & Query Router Walkthrough
     ═════════════════════════════════════════════════════════════════════════ */
  function mountCitus(root) {
    let step = 0;
    let workerCount = 2;
    let activeWorkers = [];
    let activeShards = [];
    let sqlLabel = 'Waiting for SQL query...';
    let routeColor = 'var(--c-primary)';
    let coach = {
      cls: '',
      text: 'Orders and customers tables are distributed across 16 shards by tenant_id. Click Step 1 to see how a single-tenant query skips 15 shards and hits only 1 worker.',
      nextStep: 1,
      nextLabel: 'Step 1: Single-Tenant Query',
    };

    function shardMap() {
      const w = Array.from({ length: workerCount }, () => []);
      for (let s = 0; s < 16; s++) w[s % workerCount].push(s);
      return w;
    }

    function applyStep(n) {
      step = n;
      if (n === 0) {
        workerCount = 2;
        activeWorkers = [];
        activeShards = [];
        sqlLabel = 'Waiting for SQL query...';
        routeColor = 'var(--c-primary)';
        coach = { cls: '', text: 'Citus cluster reset to 2 workers (8 shards each + replicated countries reference table).', nextStep: 1, nextLabel: 'Step 1: Single-Tenant Query' };
      } else if (n === 1) {
        const shardIdx = 42 % 16; // 10
        const wIdx = shardIdx % workerCount;
        activeWorkers = [wIdx];
        activeShards = [shardIdx];
        routeColor = 'var(--c-emerald)';
        sqlLabel = 'SELECT * FROM orders WHERE tenant_id = 42;  ->  hash(42)%16 = Shard #10';
        coach = {
          cls: 'ok',
          text: `Single-Shard Pruning: Citus hashed tenant_id=42 to Shard #10 and routed directly to Worker ${wIdx + 1} (1 hop, 15 shards skipped!).`,
          nextStep: 2,
          nextLabel: 'Step 2: Colocated JOIN',
        };
      } else if (n === 2) {
        const shardIdx = 42 % 16;
        const wIdx = shardIdx % workerCount;
        activeWorkers = [wIdx];
        activeShards = [shardIdx];
        routeColor = 'var(--c-cyan)';
        sqlLabel = 'SELECT o.*, c.name FROM orders o JOIN customers c ON o.tenant_id=c.tenant_id WHERE o.tenant_id=42;';
        coach = {
          cls: 'ok',
          text: `Colocated JOIN (Zero Network Shuffle!): Because both orders and customers share tenant_id as distribution key, matching shards live on the exact same Worker ${wIdx + 1} and join locally.`,
          nextStep: 3,
          nextLabel: 'Step 3: Missing Shard Key (Scatter)',
        };
      } else if (n === 3) {
        activeWorkers = Array.from({ length: workerCount }, (_, i) => i);
        activeShards = Array.from({ length: 16 }, (_, i) => i);
        routeColor = 'var(--c-amber)';
        sqlLabel = 'SELECT status, count(*) FROM orders GROUP BY status;  (NO tenant_id filter!)';
        coach = {
          cls: 'warn',
          text: `Scatter-Gather Fan-Out: Without tenant_id in the WHERE clause, the Coordinator must fan out to all 16 shards across all ${workerCount} workers in parallel, then merge partial counts on the Coordinator.`,
          nextStep: 4,
          nextLabel: 'Step 4: Add Worker 3 & Rebalance',
        };
      } else if (n === 4) {
        workerCount = 3;
        activeWorkers = [0, 1, 2];
        activeShards = [];
        routeColor = 'var(--c-violet)';
        sqlLabel = 'SELECT citus_rebalance_start();  ->  Online shard migration across 3 workers';
        coach = {
          cls: 'ok',
          text: 'Horizontal Scale-Out Complete: Worker 3 joined online, Citus migrated shards evenly (5-6 shards/worker) via logical replication with zero downtime, and copied the reference table to Worker 3.',
          nextStep: 0,
          nextLabel: 'Reset to 2 Workers',
        };
      }
      render();
    }

    function render() {
      const workers = shardMap();
      const wWidth = workerCount === 2 ? 390 : 280;
      const gap = workerCount === 2 ? 80 : 35;
      const startX = (960 - (workerCount * wWidth + (workerCount - 1) * gap)) / 2;

      const workerSvg = workers.map((sids, i) => {
        const wx = startX + i * (wWidth + gap);
        const wCenter = wx + wWidth / 2;
        const isHit = activeWorkers.includes(i);
        const col = isHit ? routeColor : 'var(--border-strong)';

        const chips = sids.map((sid, idx) => {
          const cols = workerCount === 2 ? 4 : 3;
          const cw = Math.floor((wWidth - 24 - (cols - 1) * 6) / cols);
          const cx = wx + 12 + (idx % cols) * (cw + 6);
          const cy = 224 + Math.floor(idx / cols) * 32;
          const hitShard = activeShards.includes(sid);
          return `
            <rect x="${cx}" y="${cy}" width="${cw}" height="24" rx="5" fill="${hitShard ? routeColor : 'var(--surface)'}" stroke="${hitShard ? routeColor : 'var(--border)'}"/>
            <text x="${cx + cw / 2}" y="${cy + 16}" text-anchor="middle" fill="${hitShard ? '#ffffff' : 'var(--text-muted)'}" font-size="10" font-weight="700" font-family="JetBrains Mono,monospace">Shard #${String(sid).padStart(2, '0')}</text>
          `;
        }).join('');

        return `
          <path d="M 480 110 C 480 148, ${wCenter} 142, ${wCenter} 184" fill="none" stroke="${col}" stroke-width="${isHit ? 3 : 1.5}" stroke-opacity="${isHit ? 0.95 : 0.35}" class="${isHit ? 'svg-flow' : ''}"/>
          <rect x="${wx}" y="184" width="${wWidth}" height="150" rx="12" fill="var(--surface-2)" stroke="${col}" stroke-width="${isHit ? 2.4 : 1.5}"/>
          <text x="${wx + 14}" y="208" fill="var(--text)" font-size="13" font-weight="800" font-family="Inter,sans-serif">Worker ${i + 1}</text>
          <text x="${wx + wWidth - 14}" y="208" text-anchor="end" fill="${isHit ? routeColor : 'var(--text-muted)'}" font-size="10.5" font-weight="700" font-family="JetBrains Mono,monospace">${sids.length} shards</text>
          ${chips}
          <rect x="${wx + 12}" y="302" width="${wWidth - 24}" height="22" rx="5" fill="var(--c-cyan-bg)" stroke="var(--c-cyan-bd)"/>
          <text x="${wCenter}" y="317" text-anchor="middle" fill="var(--c-cyan)" font-size="10" font-weight="700" font-family="JetBrains Mono,monospace">Reference Table: countries (local copy)</text>
        `;
      }).join('');

      root.innerHTML = `
        <div class="card">
          <h3>3. Citus Horizontal Sharding &amp; Query Router Visualizer <span class="pill pill-amber">Model simulation</span> <span class="pill pill-violet">Guided 4-Step Lab</span></h3>
          <p style="font-size:12.5px;color:var(--text-muted);margin:6px 0 12px">
            See why choosing the right distribution key (<code>tenant_id</code>) turns distributed SQL into single-shard hits and zero-shuffle colocated joins instead of costly scatter-gather scans.
          </p>

          <div class="sim-story-bar">
            <div class="sim-steps">
              <button type="button" class="step-pill ${step === 1 ? 'active' : ''}" data-cs="1"><span class="step-n">1</span>Single-Tenant Query</button>
              <button type="button" class="step-pill ${step === 2 ? 'active' : ''}" data-cs="2"><span class="step-n">2</span>Colocated JOIN</button>
              <button type="button" class="step-pill ${step === 3 ? 'active' : ''}" data-cs="3"><span class="step-n">3</span>Scatter-Gather</button>
              <button type="button" class="step-pill ${step === 4 ? 'active' : ''}" data-cs="4"><span class="step-n">4</span>Add Worker 3 &amp; Rebalance</button>
            </div>
            <button type="button" class="btn btn-sm" id="citResetBtn">Reset Cluster</button>
          </div>

          <div class="sim-palette" id="citDragBar">
            <span class="sim-palette-label">Bonus Drag SQL Onto Coordinator:</span>
            <span class="drag-token" data-cs="1" style="--tok-color:var(--c-emerald);--tok-bg:var(--c-emerald-bg);--tok-bd:var(--c-emerald-bd)">WHERE tenant_id=42</span>
            <span class="drag-token" data-cs="2" style="--tok-color:var(--c-cyan);--tok-bg:var(--c-cyan-bg);--tok-bd:var(--c-cyan-bd)">Colocated JOIN</span>
            <span class="drag-token" data-cs="3" style="--tok-color:var(--c-amber);--tok-bg:var(--c-amber-bg);--tok-bd:var(--c-amber-bd)">GROUP BY status (All Shards)</span>
          </div>

          <div class="sim-svg-wrap" id="citSvgDrop">
            <svg viewBox="0 0 960 348" role="img" aria-label="Citus coordinator to worker shard routing diagram">
              <!-- Coordinator -->
              <rect x="170" y="14" width="620" height="96" rx="13" fill="var(--surface-2)" stroke="var(--c-violet)" stroke-width="2.2"/>
              <text x="480" y="40" text-anchor="middle" fill="var(--c-violet)" font-size="14" font-weight="800" font-family="Inter,sans-serif">Citus Coordinator Node (Distributed Planner &amp; pg_dist_shard)</text>
              <rect x="190" y="54" width="580" height="38" rx="8" fill="var(--surface)" stroke="var(--border)"/>
              <text x="480" y="77" text-anchor="middle" fill="var(--text)" font-size="11.5" font-weight="700" font-family="JetBrains Mono,monospace">${esc(sqlLabel)}</text>
              ${workerSvg}
            </svg>
          </div>

          <div class="sim-coach ${coach.cls}">
            <span><b>What just happened:</b> ${esc(coach.text)}</span>
            <button type="button" class="btn btn-sm btn-primary" id="citNextBtn">${esc(coach.nextLabel)} &rarr;</button>
          </div>
        </div>
      `;

      root.querySelectorAll('[data-cs]').forEach((b) => {
        if (b.classList.contains('drag-token')) makeDraggable(b, { s: Number(b.dataset.cs) }, (d) => applyStep(d.s));
        else b.addEventListener('click', () => applyStep(Number(b.dataset.cs)));
      });
      root.querySelector('#citResetBtn').addEventListener('click', () => applyStep(0));
      root.querySelector('#citNextBtn').addEventListener('click', () => applyStep(coach.nextStep));
      makeDropZone(root.querySelector('#citSvgDrop'), (d) => applyStep(d.s));
    }

    render();
  }

  window.PGVisualLabs = {
    mount(container) {
      if (!container) return;
      container.innerHTML = '<div id="vlPgb"></div><div id="vlPat"></div><div id="vlCit"></div>';
      mountPgBouncer(container.querySelector('#vlPgb'));
      mountPatroni(container.querySelector('#vlPat'));
      mountCitus(container.querySelector('#vlCit'));
    }
  };
})();
