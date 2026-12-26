/* ═══════════════════════════════════════════════════════════════════════════
   PostgreSQL Engineering Hub — Core Application, Router, Explorer,
   Internals & Real Sessions, Benchmark Lab, Shared Drawer & Theme Engine
   ═══════════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const esc = (s) => (s === null || s === undefined) ? '' : String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function safeHref(url) {
    if (!url) return null;
    try {
      const u = new URL(url, location.href);
      return (u.protocol === 'http:' || u.protocol === 'https:') ? url : null;
    } catch { return null; }
  }

  function fmtBytes(n) {
    if (n === null || n === undefined) return '—';
    const units = ['B', 'KB', 'MB', 'GB', 'TB'];
    let i = 0, v = n;
    while (v >= 1024 && i < units.length - 1) { v /= 1024; i++; }
    return v.toFixed(v < 10 && i > 0 ? 1 : 0) + ' ' + units[i];
  }

  function fmtDuration(s) {
    if (s === null || s === undefined) return 'Not measured';
    if (s < 60) return s + 's';
    const m = Math.floor(s / 60), rem = s % 60;
    return `${m}m ${rem}s`;
  }

  function copyText(text, btn) {
    if (!navigator.clipboard) return;
    navigator.clipboard.writeText(text).then(() => {
      if (!btn) return;
      const prev = btn.innerHTML;
      btn.textContent = 'Copied';
      setTimeout(() => { btn.innerHTML = prev; }, 1400);
    });
  }

  const ICONS = {
    compass: '<svg class="icon" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"/></svg>',
    layers: '<svg class="icon" viewBox="0 0 24 24"><polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/></svg>',
    gauge: '<svg class="icon" viewBox="0 0 24 24"><path d="M12 14l4-4"/><path d="M3.34 19a10 10 0 1 1 17.32 0"/></svg>',
    wrench: '<svg class="icon" viewBox="0 0 24 24"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/></svg>',
    venn: '<svg class="icon" viewBox="0 0 24 24"><circle cx="9" cy="12" r="6"/><circle cx="15" cy="12" r="6"/></svg>',
    arrow: '<svg class="icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 12h14m-6-6 6 6-6 6"/></svg>',
    search: '<svg class="icon" viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
    lock: '<svg class="icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>',
    stop: '<svg class="icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="4.93" y1="4.93" x2="19.07" y2="19.07"/></svg>',
    copy: '<svg class="icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>',
    terminal: '<svg class="icon" viewBox="0 0 24 24"><polyline points="4 17 10 11 4 5"/><line x1="12" y1="19" x2="20" y2="19"/></svg>',
  };

  /* ── THEME ENGINE (Frost Blueprint Default + Obsidian Navy Toggle) ── */
  function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('pg_hub_theme', theme);
    const isLight = theme === 'light';
    $('#themeLabel').textContent = isLight ? 'Dark Mode' : 'Light Mode';
    $('#themeIcon').innerHTML = isLight
      ? '<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>'
      : '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32 1.41 1.41M2 12h2m16 0h2M4.93 19.07l1.41-1.41m11.32-11.32 1.41-1.41"/>';
  }
  applyTheme(localStorage.getItem('pg_hub_theme') || 'light');
  if (new URLSearchParams(location.search).get('embed') === '1') {
    document.body.classList.add('is-embed');
  }
  $('#themeToggleBtn').addEventListener('click', () => {
    const cur = document.documentElement.getAttribute('data-theme') || 'light';
    applyTheme(cur === 'light' ? 'dark' : 'light');
  });

  /* ── SHARED DRAWER ENGINE WITH REAL BACK STACK ── */
  let drawerStack = [];
  let lastFocus = null;

  const HubDrawer = {
    open(view, resetStack = false, push = true) {
      if (!$('#drawer').classList.contains('open')) lastFocus = document.activeElement;
      if (resetStack) drawerStack = [];
      if (push) drawerStack.push(view);

      $('#drawerHead').style.setProperty('--drawer-accent', view.accent || 'var(--c-primary)');
      $('#drawerEyebrow').textContent = view.eyebrow || 'Details';
      $('#drawerTitle').textContent = view.title || '';
      $('#drawerSubtitle').textContent = view.subtitle || '';
      $('#drawerBody').innerHTML = view.html || '';
      $('#drawerBody').scrollTop = 0;
      $('#drawerBackBtn').hidden = drawerStack.length <= 1;

      $('#drawer').classList.add('open');
      $('#backdrop').classList.add('open');
      if (typeof view.onMount === 'function') view.onMount($('#drawerBody'));
    },
    close() {
      $('#drawer').classList.remove('open');
      $('#backdrop').classList.remove('open');
      drawerStack = [];
      if (lastFocus && lastFocus.focus) lastFocus.focus();
    },
    back() {
      if (drawerStack.length > 1) {
        drawerStack.pop();
        this.open(drawerStack[drawerStack.length - 1], false, false);
      }
    }
  };

  $('#drawerCloseBtn').addEventListener('click', () => HubDrawer.close());
  $('#backdrop').addEventListener('click', () => HubDrawer.close());
  $('#drawerBackBtn').addEventListener('click', () => HubDrawer.back());
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && $('#drawer').classList.contains('open')) HubDrawer.close(); });

  /* ── DATA STORE ── */
  const MAINTENANCE_META = {
    active: { label: 'Active maintenance', color: 'var(--c-emerald)' },
    'needs-review': { label: 'Needs review', color: 'var(--c-amber)' },
    legacy: { label: 'Legacy / superseded', color: 'var(--text-dim)' },
    discontinued: { label: 'Discontinued', color: 'var(--c-rose)' },
    unknown: { label: 'Maintenance unknown', color: 'var(--text-dim)' },
  };
  const PRIMARY_ROLES = [['dba', 'DBA'], ['devops-dba', 'DevOps DBA'], ['devops', 'DevOps'], ['sre', 'SRE'], ['dbre', 'DBRE']];
  const SECONDARY_ROLES = [['data-eng', 'Data Engineer'], ['app-dev', 'App Developer'], ['security', 'Security']];
  const ALL_ROLE_LABELS = Object.fromEntries([...PRIMARY_ROLES, ...SECONDARY_ROLES]);

  const STATE = {
    hub: null,
    roles: null,
    bench: null,
    transcripts: null,
    syllabus: null,
    projectsById: {},
    routeState: {},
  };

  // Expose shared helpers for companion modules
  window.PGHub = { $, $$, esc, safeHref, fmtBytes, fmtDuration, copyText, ICONS, Drawer: HubDrawer, STATE };

  async function fetchJson(path, optional = false) {
    try {
      const resp = await fetch(path);
      if (!resp.ok) {
        if (optional) return null;
        throw new Error(`${path} returned HTTP ${resp.status}`);
      }
      return await resp.json();
    } catch (err) {
      if (optional) return null;
      throw err;
    }
  }

  async function loadAllData() {
    const [hub, roles, bench, transcripts, syllabus] = await Promise.all([
      fetchJson('hub_data.json'),
      fetchJson('roles_public.json'),
      fetchJson('benchmarks.json'),
      fetchJson('transcripts.json'),
      fetchJson('syllabus_roles.json', true),
    ]);
    STATE.hub = hub;
    STATE.roles = roles;
    STATE.bench = bench;
    STATE.transcripts = transcripts;
    STATE.syllabus = syllabus;
    STATE.projectsById = Object.fromEntries(hub.projects.map((p) => [p.id, p]));
    hub.categories.forEach((cat) => {
      cat.tools = cat.projectIds.map((id) => STATE.projectsById[id]).filter(Boolean);
    });
  }

  /* ── HOME VIEW ── */
  function renderHome() {
    const projects = STATE.hub.projects;
    const totalTools = projects.length;
    const reviewedN = projects.filter((p) => p.reviewed).length;
    const roleMappedN = projects.filter((p) => p.roles && p.roles.length).length;
    const metricsLiveN = projects.filter((p) => p.metrics && p.metrics.stars && p.metrics.stars.value !== null).length;
    const totalResources = STATE.hub.resources.subcats.reduce((n, s) => n + s.tools.length, 0);
    const benchRuns = STATE.bench.logical_backup_runs.length + STATE.bench.physical_backup_runs.length;
    const syllabusCount = STATE.syllabus ? STATE.syllabus.activities.length : 0;

    const pgStats = [
      { val: 'C', badge: 'Core', label: 'Primary Language', sub: 'postgres/postgres', accent: 'var(--c-primary)' },
      { val: '23,099', badge: 'Mirror', label: 'GitHub Mirror Stars', sub: 'Snapshot 2026-12-06', accent: 'var(--c-cyan)' },
      { val: '2,825', badge: '12mo', label: 'Recent Commits', sub: '31 git committers*', accent: 'var(--c-emerald)' },
      { val: '19.0', badge: 'Latest', label: 'Major Release', sub: '5 supported branches', accent: 'var(--c-amber)' },
      { val: String(totalTools), badge: `${STATE.hub.categories.length} Cats`, label: 'Catalogued Projects', sub: `${reviewedN} manually reviewed`, accent: 'var(--c-violet)' },
    ];

    const pillars = [
      {
        route: 'ecosystem', icon: ICONS.compass, accent: 'var(--c-primary)',
        title: 'Ecosystem Explorer',
        desc: `${totalTools} deduplicated PostgreSQL tools & extensions with role tags, independent Reviewed vs. Maintained status, and weekly GitHub API metrics.`,
        cta: 'Browse catalogue'
      },
      {
        route: 'internals', icon: ICONS.layers, accent: 'var(--c-cyan)',
        title: 'Internals & Visual Labs',
        desc: 'MVCC with real captured 2-terminal psql output, WAL lifecycle stepper, plus interactive drag-and-drop PgBouncer, Patroni + etcd, and Citus visualizers.',
        cta: 'Open visual labs'
      },
      {
        route: 'benchmarks', icon: ICONS.gauge, accent: 'var(--c-emerald)',
        title: 'Benchmark Lab',
        desc: `${benchRuns} real measured logical & physical backup runs on a 37 GB database — complete with environment caveats and plain-English engineering verdicts.`,
        cta: 'Inspect measurements'
      },
      {
        route: 'utilities', icon: ICONS.wrench, accent: 'var(--c-amber)',
        title: 'DBA Utilities',
        desc: '5 zero-backend tools: postgresql.conf calculator, OOM memory & PgBouncer sizer, native generate_series() test-data builder, backup estimator, pg_hba tester.',
        cta: 'Launch 5 tools'
      },
      {
        route: 'careers', icon: ICONS.venn, accent: 'var(--c-violet)',
        title: 'Careers & DBA Evolution',
        desc: `Interactive 3-circle Venn map showing how DBAs expanded into SRE (DBRE) & DevOps/Cloud — mapped to ${syllabusCount || 255} production tickets + O*NET baseline.`,
        cta: 'Explore role map'
      },
    ];

    const hubMetrics = [
      { val: String(totalTools), badge: 'Unique', label: 'Canonical Projects', sub: `Across ${STATE.hub.categories.length} categories`, accent: 'var(--c-primary)' },
      { val: String(reviewedN), badge: `${Math.round(reviewedN / totalTools * 100)}%`, label: 'Human Reviewed', sub: 'Repo & license checked', accent: 'var(--c-emerald)' },
      { val: String(roleMappedN), badge: '5 Roles', label: 'Role-Mapped Projects', sub: 'DBA / DevOps / SRE / DBRE', accent: 'var(--c-cyan)' },
      { val: metricsLiveN ? String(metricsLiveN) : 'Weekly CI', badge: metricsLiveN ? 'Live' : 'Ready', label: 'GitHub Metrics Pipeline', sub: `${totalResources} learning resources`, accent: 'var(--c-amber)' },
    ];

    return `
      <section class="page-hero">
        <div>
          <div class="eyebrow">Independent PostgreSQL Platform &middot; Evidence-Labeled &middot; Zero Backend</div>
          <h1>PostgreSQL Engineering Hub</h1>
          <p>Discover the PostgreSQL ecosystem, understand internals through real captured terminal sessions and interactive architecture models, review measured benchmarks with verdicts, and map modern DBA careers.</p>
        </div>
        <div class="pill-row">
          <span class="pill pill-primary"><span class="dot" style="background:var(--c-primary)"></span>Living Catalogue</span>
          <span class="pill pill-emerald"><span class="dot" style="background:var(--c-emerald)"></span>Weekly GitHub Metrics</span>
          <span class="pill pill-amber"><span class="dot" style="background:var(--c-amber)"></span>Engineering Honesty</span>
        </div>
      </section>

      <div class="kpi-grid">
        ${pgStats.map((s) => `
          <div class="kpi" style="--kpi-accent:${s.accent}">
            <div class="kpi-top"><span class="kpi-val">${esc(s.val)}</span><span class="kpi-badge">${esc(s.badge)}</span></div>
            <div class="kpi-label">${esc(s.label)}</div>
            <div class="kpi-sub">${esc(s.sub)}</div>
          </div>
        `).join('')}
      </div>

      <p style="font-size:11.5px;color:var(--text-muted);margin:-10px 0 22px">
        PostgreSQL server metrics snapshot taken 2026-12-06 from the GitHub mirror + postgresql.org/support/versioning. *GitHub committers reflects commit-bit holders, not mailing-list patch authors (see <a href="https://commitfest.postgresql.org" target="_blank" rel="noopener">commitfest.postgresql.org</a>).
      </p>

      <div class="sec-head">
        <div>
          <h2>Five Focused Engineering Areas</h2>
          <p>Designed as the public reference &amp; visual learning hub — hands-on terminal execution lives in StackOps &amp; Production Labs.</p>
        </div>
      </div>

      <div class="pillars-grid">
        ${pillars.map((p) => `
          <a class="pillar-card" href="#${p.route}" style="--p-accent:${p.accent}">
            <div class="pillar-icon">${p.icon}</div>
            <h3>${esc(p.title)}</h3>
            <p>${esc(p.desc)}</p>
            <span class="pillar-cta">${esc(p.cta)} ${ICONS.arrow}</span>
          </a>
        `).join('')}
      </div>

      <div class="sec-head">
        <div>
          <h2>Catalogue Transparency &amp; Honesty Conventions</h2>
          <p>Every number and label carries explicit provenance — never overclaimed, never fabricated.</p>
        </div>
      </div>

      <div class="kpi-grid cols-4">
        ${hubMetrics.map((s) => `
          <div class="kpi" style="--kpi-accent:${s.accent}">
            <div class="kpi-top"><span class="kpi-val">${esc(s.val)}</span><span class="kpi-badge">${esc(s.badge)}</span></div>
            <div class="kpi-label">${esc(s.label)}</div>
            <div class="kpi-sub">${esc(s.sub)}</div>
          </div>
        `).join('')}
      </div>

      <div class="callout info">
        <b>Methodology:</b> ${esc(STATE.hub.methodology)}
      </div>
    `;
  }

  /* ── ECOSYSTEM EXPLORER ── */
  function renderEcosystem() {
    const total = STATE.hub.projects.length;
    const reviewed = STATE.hub.projects.filter((p) => p.reviewed).length;
    return `
      <section class="page-hero">
        <div>
          <div class="eyebrow">Living PostgreSQL Catalogue &middot; Weekly GitHub API Refresh</div>
          <h1>Ecosystem Explorer</h1>
          <p>${total} deduplicated PostgreSQL tools, extensions, and platforms across ${STATE.hub.categories.length} categories (${reviewed} manually reviewed, ${total - reviewed} discovery candidates). Reviewed status and maintenance health are tracked independently.</p>
        </div>
      </section>

      <div class="card" style="padding:14px 16px">
        <div style="font-family:var(--font-mono);font-size:10px;font-weight:800;text-transform:uppercase;letter-spacing:0.08em;color:var(--text-muted);margin-bottom:6px">Primary Engineering Roles</div>
        <div class="seg-bar" id="ecoPrimaryRoles" style="margin-bottom:10px"></div>
        <div style="font-family:var(--font-mono);font-size:10px;font-weight:800;text-transform:uppercase;letter-spacing:0.08em;color:var(--text-muted);margin-bottom:6px">Other Audiences</div>
        <div class="seg-bar" id="ecoSecondaryRoles" style="margin-bottom:14px"></div>

        <div class="toolbar" style="margin-bottom:0">
          <div class="search-wrap">
            ${ICONS.search}
            <input class="input" id="ecoSearch" type="search" placeholder="Search projects, categories, descriptions (Patroni, pgvector, pgBackRest, Citus)...">
          </div>
          <select class="select" id="ecoReviewed">
            <option value="">Reviewed: Any</option>
            <option value="yes">Reviewed Only</option>
            <option value="no">Not Yet Reviewed</option>
          </select>
          <select class="select" id="ecoMaint">
            <option value="">Maintenance: Any</option>
            <option value="active">Active Maintenance</option>
            <option value="needs-review">Needs Review</option>
            <option value="legacy">Legacy / Superseded</option>
            <option value="discontinued">Discontinued</option>
            <option value="unknown">Maintenance Unknown</option>
          </select>
          <button type="button" class="btn" id="ecoReset">Reset</button>
        </div>
      </div>

      <div style="display:flex;justify-content:space-between;align-items:center;margin:4px 0 12px;font-size:12px;color:var(--text-muted)">
        <span id="ecoCount"></span>
        <span>Click any project card to inspect license, PG compatibility, metrics provenance, and official links.</span>
      </div>
      <div id="ecoCatList"></div>
    `;
  }

  function bindEcosystem(sub) {
    STATE.routeState.ecoRole = null;
    const pWrap = $('#ecoPrimaryRoles');
    const sWrap = $('#ecoSecondaryRoles');

    function addChip(container, id, label, active) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'seg-btn' + (active ? ' active' : '');
      btn.textContent = label;
      btn.addEventListener('click', () => {
        STATE.routeState.ecoRole = id;
        $$('#ecoPrimaryRoles .seg-btn, #ecoSecondaryRoles .seg-btn').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        renderEcoList();
      });
      container.appendChild(btn);
    }

    addChip(pWrap, null, 'All Roles', true);
    PRIMARY_ROLES.forEach(([id, lbl]) => addChip(pWrap, id, lbl, false));
    SECONDARY_ROLES.forEach(([id, lbl]) => addChip(sWrap, id, lbl, false));

    $('#ecoSearch').addEventListener('input', renderEcoList);
    $('#ecoReviewed').addEventListener('change', renderEcoList);
    $('#ecoMaint').addEventListener('change', renderEcoList);
    $('#ecoReset').addEventListener('click', () => {
      $('#ecoSearch').value = '';
      $('#ecoReviewed').value = '';
      $('#ecoMaint').value = '';
      STATE.routeState.ecoRole = null;
      $$('#ecoPrimaryRoles .seg-btn, #ecoSecondaryRoles .seg-btn').forEach((b, i) => b.classList.toggle('active', i === 0));
      renderEcoList();
    });

    renderEcoList();
    if (sub) {
      requestAnimationFrame(() => {
        const el = document.getElementById(sub);
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    }
  }

  function renderEcoList() {
    const q = ($('#ecoSearch')?.value || '').trim().toLowerCase();
    const revF = $('#ecoReviewed')?.value || '';
    const maintF = $('#ecoMaint')?.value || '';
    const roleF = STATE.routeState.ecoRole;
    const list = $('#ecoCatList');
    let total = 0, shown = 0;
    list.innerHTML = '';

    STATE.hub.categories.forEach((cat) => {
      const matches = cat.tools.filter((t) => {
        total++;
        if (revF === 'yes' && !t.reviewed) return false;
        if (revF === 'no' && t.reviewed) return false;
        if (maintF && (t.maintenance || 'unknown') !== maintF) return false;
        if (roleF && !(t.roles || []).includes(roleF)) return false;
        if (q) {
          const hay = (t.name + ' ' + (t.aliases || []).join(' ') + ' ' + t.desc + ' ' + cat.name).toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });
      if (!matches.length) return;
      shown += matches.length;

      const block = document.createElement('div');
      block.className = 'eco-cat-block';
      block.id = 'cat-' + cat.id;
      block.innerHTML = `<div class="eco-cat-head"><h3>${esc(cat.name)}</h3><span class="pill mono">${matches.length}</span></div>`;
      const grid = document.createElement('div');
      grid.className = 'eco-grid';

      matches.forEach((t) => {
        const mm = MAINTENANCE_META[t.maintenance] || MAINTENANCE_META.unknown;
        const aliasTxt = (t.aliases && t.aliases.length) ? ` <span style="font-weight:500;color:var(--text-muted)">(aka ${esc(t.aliases.join(', '))})</span>` : '';
        const card = document.createElement('button');
        card.type = 'button';
        card.className = 'tool-card';
        card.innerHTML = `
          <div class="tool-top">
            <div class="tool-name">${esc(t.name)}${aliasTxt}</div>
            <span class="dot" style="background:${mm.color};margin-top:5px" title="${esc(mm.label)}"></span>
          </div>
          <div class="tool-desc">${esc(t.desc)}</div>
          <div class="pill-row">
            ${(t.roles || []).map((r) => `<span class="pill">${esc(ALL_ROLE_LABELS[r] || r)}</span>`).join('')}
            ${t.reviewed ? '<span class="pill pill-emerald">Reviewed</span>' : ''}
            ${t.metrics && t.metrics.stars && t.metrics.stars.value !== null ? `<span class="pill mono">${Number(t.metrics.stars.value).toLocaleString()} stars</span>` : ''}
          </div>
        `;
        card.addEventListener('click', () => openProjectDrawer(cat, t));
        grid.appendChild(card);
      });

      block.appendChild(grid);
      list.appendChild(block);
    });

    $('#ecoCount').textContent = `${shown} of ${total} category placements shown (${STATE.hub.projects.length} unique projects)`;
    if (!shown) list.innerHTML = '<div class="card" style="text-align:center;color:var(--text-muted)">No projects match these filters.</div>';
  }

  function formatMetricValue(val) {
    if (val === null || val === undefined) return null;
    if (typeof val === 'object') {
      // Fix: collect_metrics.py stores latestRelease as {tag, publishedAt}
      if (val.tag) {
        const d = val.publishedAt ? String(val.publishedAt).slice(0, 10) : '';
        return d ? `${val.tag} (${d})` : String(val.tag);
      }
      return JSON.stringify(val);
    }
    if (typeof val === 'number') return val.toLocaleString();
    if (/^\d{4}-\d{2}-\d{2}T/.test(String(val))) return String(val).slice(0, 10);
    return String(val);
  }

  function openProjectDrawer(cat, t) {
    const mm = MAINTENANCE_META[t.maintenance] || MAINTENANCE_META.unknown;
    const safe = safeHref(t.officialUrl);
    const metricRow = (label, m) => {
      const formatted = m ? formatMetricValue(m.value) : null;
      if (!formatted) return `<div class="kv-item"><b>${esc(label)}</b><span style="color:var(--text-muted)">Not yet collected</span></div>`;
      return `<div class="kv-item"><b>${esc(label)}</b><span>${esc(formatted)} <small style="color:var(--text-dim)">(${esc(m.collectedAt || '—')})</small></span></div>`;
    };

    const profilePairs = [
      ['License', t.license],
      ['PostgreSQL Versions', t.pgVersions],
      ['Platforms', (t.platforms || []).join(', ') || null],
      ['Languages', (t.languages || []).join(', ') || null],
      ['Repository', t.repo],
      ['Last Reviewed', t.review && t.review.lastReviewed],
    ];

    const html = `
      <div class="d-sec">
        <div class="pill-row">
          ${t.reviewed ? '<span class="pill pill-emerald">Human Reviewed</span>' : '<span class="pill">Not Yet Reviewed</span>'}
          <span class="pill" style="color:${mm.color}"><span class="dot" style="background:${mm.color}"></span>${esc(mm.label)}</span>
          ${(t.roles || []).map((r) => `<span class="pill pill-primary">${esc(ALL_ROLE_LABELS[r] || r)}</span>`).join('')}
        </div>
      </div>
      <div class="d-sec">
        <h4>Overview</h4>
        <p style="margin:0;font-size:13px;color:var(--text-2);line-height:1.55">${esc(t.desc)}</p>
      </div>
      <div class="d-sec">
        <h4>Technical Profile &amp; Metrics</h4>
        <div class="kv-grid">
          ${profilePairs.map(([k, v]) => `<div class="kv-item"><b>${esc(k)}</b><span>${v ? esc(v) : '<span style="color:var(--text-dim)">Not yet reviewed</span>'}</span></div>`).join('')}
          ${t.metrics ? metricRow('GitHub Stars', t.metrics.stars) + metricRow('Forks', t.metrics.forks) + metricRow('Contributors', t.metrics.contributors) + metricRow('Latest Release', t.metrics.latestRelease) + metricRow('Last Activity', t.metrics.lastActivity) : ''}
        </div>
      </div>
      <div class="d-sec">
        <h4>Official Link</h4>
        ${safe ? `<a class="btn" href="${esc(safe)}" target="_blank" rel="noopener">${esc(t.officialUrl)}</a>` : `<span style="color:var(--text-muted);font-size:12px">${esc(t.officialUrl || 'No official URL recorded')}</span>`}
      </div>
      <div class="callout ${t.reviewed ? 'ok' : ''}" style="font-size:11.5px">
        ${t.reviewed
          ? `<b>Review Evidence:</b> ${esc(t.review.note || '')} ${t.review.evidenceUrl ? `<br>Source: ${esc(t.review.evidenceUrl)}` : ''}`
          : 'Not yet manually reviewed — treat as a discovery candidate until checked against its official repository.'}
      </div>
    `;

    HubDrawer.open({
      eyebrow: cat.name + (t.categories && t.categories.length > 1 ? ` (+${t.categories.length - 1} categories)` : ''),
      title: t.name,
      subtitle: (t.roles || []).map((r) => ALL_ROLE_LABELS[r] || r).join(' · ') || 'PostgreSQL Ecosystem Project',
      accent: mm.color,
      html,
    }, true);
  }

  /* ── INTERNALS & VISUAL LABS (MVCC Real Transcript + WAL Stepper + 3 Interactive Visualizers) ── */
  function renderMomentCell(m, row) {
    if (m.kind === 'blank') {
      return `<div class="term-cell term-blank" style="grid-row:${row};grid-column:${m.col}">${esc(m.prompt || 'postgres=#')}</div>`;
    }
    return `<div class="term-cell" style="grid-row:${row};grid-column:${m.col}">
      ${m.blocked_marker ? `<div class="lock-badge blocked">${ICONS.stop} ${esc(m.blocked_label || 'BLOCKED')}</div>` : ''}
      ${m.lock_marker === 'start' ? `<div class="lock-badge held">${ICONS.lock} ${esc(m.lock_label || 'Lock held')}</div>` : ''}
      <div class="term-line"><span class="term-prompt">${esc(m.prompt)}</span> ${esc(m.input)}</div>
      ${m.output ? `<pre class="term-output">${esc(m.output)}</pre>` : ''}
      ${m.note ? `<div class="term-note">${esc(m.note)}</div>` : ''}
    </div>`;
  }

  function renderTranscript(t) {
    const cols = { T1: 1, T2: 2 };
    const moments = t.moments.map((m) => ({ ...m, col: cols[m.terminal] }));
    const headerOffset = 1;
    let spanHtml = '', openSpan = null;
    moments.forEach((m, i) => {
      const row = i + 1 + headerOffset;
      if (m.lock_marker === 'start') openSpan = { col: m.col, from: row };
      if (m.lock_marker === 'end' && openSpan) {
        spanHtml += `<div class="lock-span-band" style="grid-column:${openSpan.col};grid-row:${openSpan.from} / ${row + 1}"></div>`;
        openSpan = null;
      }
    });
    if (openSpan) spanHtml += `<div class="lock-span-band" style="grid-column:${openSpan.col};grid-row:${openSpan.from} / ${moments.length + 1 + headerOffset}"></div>`;

    return `
      <div class="card">
        <h3>${esc(t.title)} <span class="pill pill-emerald">${esc(t.tag)}</span></h3>
        <p style="font-size:13px;color:var(--text-2);margin:8px 0">${esc(t.summary)}</p>
        <p class="mono" style="font-size:11px;color:var(--text-muted);margin:0 0 10px">PostgreSQL ${esc(t.postgresql_version)} &middot; ${esc(t.supplied_by)}</p>
        ${t.concurrency_note ? `<div class="callout info" style="margin-bottom:10px"><b>Timeline:</b> ${esc(t.concurrency_note)}</div>` : ''}
        ${t.caveat ? `<div class="callout warn" style="margin-bottom:10px"><b>Caveat:</b> ${esc(t.caveat)}</div>` : ''}
        <div class="term-grid" style="grid-template-rows:repeat(${moments.length + headerOffset}, auto)">
          <div class="term-col-label" style="grid-row:1;grid-column:1">Terminal 1 (Session A)</div>
          <div class="term-col-label" style="grid-row:1;grid-column:2">Terminal 2 (Session B)</div>
          ${spanHtml}
          ${moments.map((m, i) => renderMomentCell(m, i + 1 + headerOffset)).join('')}
        </div>
      </div>
    `;
  }

  function renderInternals() {
    return `
      <section class="page-hero">
        <div>
          <div class="eyebrow">Real Captured Sessions &amp; Interactive Architecture Models</div>
          <h1>Internals &amp; Visual Labs</h1>
          <p>Every module is explicitly labeled: <b>Real execution</b> (captured PostgreSQL 18.7 terminal sessions) vs. <b>Model simulation</b> (interactive drag-and-drop architecture visualizers). Want to type live SQL against real VMs &amp; containers? Launch <b>StackOps</b> or <b>Production Labs</b>.</p>
        </div>
        <div class="seg-bar" id="internalsSubNav">
          <button type="button" class="seg-btn active" data-sub="visual">Interactive Architecture Labs (3)</button>
          <button type="button" class="seg-btn" data-sub="mvcc">MVCC &amp; Real psql Session</button>
          <button type="button" class="seg-btn" data-sub="wal">WAL Lifecycle &amp; Stepper</button>
        </div>
      </section>

      <div id="internalsPane-visual">
        <div id="visualLabsMount"></div>
      </div>

      <div id="internalsPane-mvcc" style="display:none">
        <div class="card">
          <h3>MVCC (Multi-Version Concurrency Control) <span class="pill pill-primary">Engineering Guide</span></h3>
          <p style="font-size:13px;color:var(--text-2);margin:10px 0 0;line-height:1.6">
            PostgreSQL never updates a row in place. An <code>UPDATE</code> writes a brand-new tuple version and marks the old one's <code>xmax</code>; a <code>DELETE</code> sets <code>xmax</code> without writing a new row. Every tuple carries <code>xmin</code> and <code>xmax</code>, and visibility is decided against your transaction's <b>snapshot</b> — not simply whether <code>xmax</code> is null. A tuple can be dead to every new query yet still unreclaimable by <code>VACUUM</code> if an older transaction is holding a snapshot open. HOT (heap-only tuple) updates avoid index churn when no indexed column changes and free space exists on the same 8 KB page.
          </p>
        </div>
        ${STATE.transcripts.map(renderTranscript).join('')}
      </div>

      <div id="internalsPane-wal" style="display:none">
        <div class="card">
          <h3>WAL (Write-Ahead Logging) &amp; Durability <span class="pill pill-primary">Engineering Guide</span></h3>
          <p style="font-size:13px;color:var(--text-2);margin:10px 0 0;line-height:1.6">
            The precise WAL rule is: <b>WAL must reach durable storage before the corresponding dirty data page is written back to its heap file on disk.</b> Data pages are routinely modified in <code>shared_buffers</code> before WAL is flushed; durability guarantees depend on when WAL is flushed locally or on standbys according to <code>synchronous_commit</code> (<code>off</code>, <code>local</code>, <code>remote_write</code>, <code>on</code>, <code>remote_apply</code>). Critically, the primary's background-writer/checkpoint flush and WAL streaming to a standby proceed <b>concurrently</b>, not as one linear chain.
          </p>
        </div>

        <div class="card">
          <h3>WAL Lifecycle Stepper <span class="pill pill-amber">Model simulation</span></h3>
          <div class="callout warn" style="margin-top:10px">
            <b>Reading order &ne; execution order:</b> Steps 1&ndash;4 happen on the primary and steps 5&ndash;8 on the standby. The primary's dirty data-page flush is independent and concurrent with standby replay &mdash; guaranteed only to occur after stage 4.
          </div>
          <div class="toolbar" style="margin-top:12px">
            <button type="button" class="btn btn-primary" id="walNextBtn">Next Stage</button>
            <button type="button" class="btn" id="walResetBtn">Reset</button>
            <select class="select" id="walSyncSelect">
              <option value="off">synchronous_commit = off</option>
              <option value="local" selected>synchronous_commit = local</option>
              <option value="remote_write">synchronous_commit = remote_write</option>
              <option value="on">synchronous_commit = on</option>
              <option value="remote_apply">synchronous_commit = remote_apply</option>
            </select>
          </div>
          <div id="walStagesView" style="display:grid;gap:7px;margin-top:10px"></div>
          <div id="walAckBanner" class="callout info" style="margin-top:12px;margin-bottom:0"></div>
        </div>
      </div>

      <div class="callout info" style="display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap;margin-top:18px">
        <div>
          <b>Want hands-on terminal execution instead of a model?</b> Run real Patroni, PgBouncer, VACUUM, PITR, and Citus commands on live Linux VMs via <b>StackOps</b> or the 42-day <b>PostgreSQL Production Labs</b>.
        </div>
        <a class="btn btn-primary" href="https://labs.postgreshelp.com" target="_blank" rel="noopener">Open Production Labs</a>
      </div>
    `;
  }

  function bindInternals(sub) {
    const showSub = (id) => {
      $$('#internalsSubNav .seg-btn').forEach((b) => b.classList.toggle('active', b.dataset.sub === id));
      ['visual', 'mvcc', 'wal'].forEach((k) => {
        const p = $('#internalsPane-' + k);
        if (p) p.style.display = k === id ? '' : 'none';
      });
    };
    $$('#internalsSubNav .seg-btn').forEach((b) => b.addEventListener('click', () => showSub(b.dataset.sub)));
    if (sub === 'mvcc' || sub === 'wal') showSub(sub);

    // Mount 3 Drag-and-Drop Architecture Visual Labs
    if (window.PGVisualLabs) window.PGVisualLabs.mount($('#visualLabsMount'));

    // Mount WAL Stepper
    const stages = [
      { n: 1, lsn: '0/1A00040', side: 'Primary', text: 'Record generation: backend executes DML and creates a WAL record tagged with a monotonically increasing LSN.' },
      { n: 2, lsn: '0/1A00040', side: 'Primary', text: 'WAL buffer insert: WAL record is inserted into shared WAL buffers; data page may already be dirty in shared_buffers.' },
      { n: 3, lsn: '0/1A000A8', side: 'Primary', text: 'OS write: WAL buffers are written to the OS page cache (survives process crash, not host power loss).' },
      { n: 4, lsn: '0/1A000A8', side: 'Primary', text: 'Durable flush (fsync): WAL reaches stable disk on primary. Dirty heap pages are now legally allowed to be flushed.' },
      { n: 5, lsn: '0/1A000A8', side: 'Network', text: 'WAL sender streams record bytes over TCP replication protocol to standby WAL receiver (concurrent with primary page flush).' },
      { n: 6, lsn: '0/1A000A8', side: 'Standby', text: 'Standby write: WAL receiver writes received bytes to standby OS page cache.' },
      { n: 7, lsn: '0/1A000A8', side: 'Standby', text: 'Standby flush (fsync): WAL is durable on standby disk; standby survives its own power loss.' },
      { n: 8, lsn: '0/1A000A8', side: 'Standby', text: 'Standby replay: startup process applies WAL to standby pages; read queries on standby now see the committed row.' },
    ];
    const ackStage = { off: 2, local: 4, remote_write: 6, on: 7, remote_apply: 8 };
    let step = 1;

    function renderWal() {
      const mode = $('#walSyncSelect').value;
      const ackAt = ackStage[mode];
      $('#walStagesView').innerHTML = stages.map((st) => {
        const active = st.n === step;
        const done = st.n < step;
        const isAck = st.n === ackAt;
        const cls = active ? 'sim-slot busy' : (done ? 'sim-slot ok' : 'sim-slot');
        return `<div class="${cls}">
          <div><b class="mono">Stage ${st.n}</b> <span class="pill">${esc(st.side)}</span> <span class="mono" style="font-size:10.5px;color:var(--text-muted)">LSN ${st.lsn}</span><div style="margin-top:3px;color:var(--text-2)">${esc(st.text)}</div></div>
          ${isAck ? `<span class="pill pill-amber">COMMIT ACK (${esc(mode)})</span>` : ''}
        </div>`;
      }).join('');
      $('#walAckBanner').innerHTML = step >= ackAt
        ? `<b>Client acknowledged at Stage ${ackAt}</b> (<code>synchronous_commit = ${esc(mode)}</code>). Current cursor: Stage ${step} of ${stages.length}.`
        : `<b>Waiting for Stage ${ackAt}</b> before acknowledging COMMIT to client under <code>synchronous_commit = ${esc(mode)}</code>.`;
    }
    $('#walNextBtn').addEventListener('click', () => { step = step >= stages.length ? 1 : step + 1; renderWal(); });
    $('#walResetBtn').addEventListener('click', () => { step = 1; renderWal(); });
    $('#walSyncSelect').addEventListener('change', renderWal);
    renderWal();
  }

  /* ── BENCHMARK LAB (FROST BLUEPRINT SHOWCASE) ── */
  function renderBenchmarks() {
    const exp = STATE.bench.experiment;
    const logical = STATE.bench.logical_backup_runs;
    const physical = STATE.bench.physical_backup_runs;

    const compLogical = logical.filter((r) => r.configuration.comparable_backup_format);
    const compPhysical = physical.filter((r) => r.configuration.comparable_backup_format);

    const fastestLogical = compLogical.reduce((a, b) => (b.results.duration_seconds < a.results.duration_seconds ? b : a));
    const smallestLogical = compLogical.filter((r) => r.results.output_size_bytes).reduce((a, b) => (b.results.output_size_bytes < a.results.output_size_bytes ? b : a));
    const fastestPhysical = compPhysical.filter((r) => r.results.duration_seconds > 0).reduce((a, b) => (b.results.duration_seconds < a.results.duration_seconds ? b : a));
    const smallestPhysical = compPhysical.filter((r) => r.results.output_size_bytes).reduce((a, b) => (b.results.output_size_bytes < a.results.output_size_bytes ? b : a));

    const maxLogDur = Math.max(...logical.map((r) => r.results.duration_seconds || 0));
    const maxPhysDur = Math.max(...physical.filter((r) => r.configuration.format !== 'zip').map((r) => r.results.duration_seconds || 0));

    const kpis = [
      { val: exp.database_logical_size_label, badge: 'Source DB', label: 'Database Logical Size', sub: `Measured ${exp.collected_at}`, accent: 'var(--c-primary)' },
      { val: fmtDuration(fastestLogical.results.duration_seconds), badge: 'dir -j 4', label: 'Fastest Logical Dump', sub: `${fastestLogical.results.output_size_label} output`, accent: 'var(--c-emerald)' },
      { val: smallestLogical.results.output_size_label, badge: 'custom -Z 9', label: 'Smallest Logical Dump', sub: 'Only 19 MB smaller than -Z 5', accent: 'var(--c-cyan)' },
      { val: fmtDuration(fastestPhysical.results.duration_seconds), badge: 'tar', label: 'Fastest Physical Full', sub: `${fastestPhysical.results.output_size_label} raw output`, accent: 'var(--c-amber)' },
      { val: '17s', badge: 'Measured', label: 'Physical Restore + Recover', sub: 'Backup side was bottleneck', accent: 'var(--c-violet)' },
    ];

    const rowHtml = (r, fastId, smallId, maxDur) => {
      const isFast = r.id === fastId, isSmall = r.id === smallId;
      const dur = r.results.duration_seconds;
      const pct = dur ? Math.min(100, Math.round((dur / maxDur) * 100)) : 0;
      return `<tr class="${isFast || isSmall ? 'bench-best' : ''}">
        <td>${esc(r.configuration.format)}
          ${isFast ? '<span class="pill pill-emerald" style="margin-left:6px">FASTEST</span>' : ''}
          ${isSmall ? '<span class="pill pill-cyan" style="margin-left:6px">SMALLEST</span>' : ''}
        </td>
        <td class="mono">${esc(r.configuration.options || '—')}</td>
        <td class="mono">${fmtDuration(dur)}</td>
        <td class="bench-bar-cell">${dur ? `<div class="bench-bar-track"><div class="bench-bar-fill" style="width:${pct}%"></div></div>` : '—'}</td>
        <td class="mono">${r.results.output_size_label ? esc(r.results.output_size_label) : '—'}</td>
        <td class="mono">${r.results.throughput_bytes_per_second ? fmtBytes(r.results.throughput_bytes_per_second) + '/s' : '—'}</td>
      </tr>`;
    };

    return `
      <section class="page-hero">
        <div>
          <div class="eyebrow">Measured Evidence &middot; Reproducible Verdicts &middot; Provenance Tagged</div>
          <h1>PostgreSQL Benchmark Lab</h1>
          <p>Every number below is explicitly labeled <b>Measured</b> or <b>Calculated</b>, paired with environment disclosures and plain-English engineering verdicts.</p>
        </div>
        <a class="btn" href="#utilities">Open Backup Window &amp; RPO/RTO Estimator ${ICONS.arrow}</a>
      </section>

      <div class="kpi-grid">
        ${kpis.map((k) => `
          <div class="kpi" style="--kpi-accent:${k.accent}">
            <div class="kpi-top"><span class="kpi-val">${esc(k.val)}</span><span class="kpi-badge">${esc(k.badge)}</span></div>
            <div class="kpi-label">${esc(k.label)}</div>
            <div class="kpi-sub">${esc(k.sub)}</div>
          </div>
        `).join('')}
      </div>

      <div class="callout warn">
        <b>Environment disclosure:</b> ${esc(exp.environment_note)}
      </div>

      <div class="card">
        <h3>Logical Backup (<code>pg_dump</code>) &mdash; Format &amp; Compression Comparison <span class="pill pill-emerald">Measured</span> <span class="pill">37 GB DB</span></h3>
        <p style="font-size:12.5px;color:var(--text-muted);margin:6px 0 0">Throughput is calculated (<code>37 GB &divide; duration</code>), not independently metered. Parallel dump (<code>-j</code>) requires directory format; parallel restore (<code>pg_restore -j</code>) supports custom and directory formats.</p>
        <div class="bench-table-wrap">
          <table class="bench-table">
            <thead><tr><th>Format</th><th>Options</th><th>Duration</th><th>Relative Time</th><th>Output Size</th><th>Throughput (Calc)</th></tr></thead>
            <tbody>${logical.map((r) => rowHtml(r, fastestLogical.id, smallestLogical.id, maxLogDur)).join('')}</tbody>
          </table>
        </div>
      </div>

      <div class="card">
        <h3>Physical Backup &amp; Incremental Comparison <span class="pill pill-emerald">Measured</span> <span class="pill">37 GB DB</span></h3>
        <p style="font-size:12.5px;color:var(--text-muted);margin:6px 0 0">Includes full plain/tar, zip -9 extreme compression, three incremental passes, <code>combine</code>, and restore + recover timing.</p>
        <div class="bench-table-wrap">
          <table class="bench-table">
            <thead><tr><th>Method</th><th>Options</th><th>Duration</th><th>Relative Time</th><th>Output Size</th><th>Throughput (Calc)</th></tr></thead>
            <tbody>${physical.map((r) => rowHtml(r, fastestPhysical.id, smallestPhysical.id, maxPhysDur)).join('')}</tbody>
          </table>
        </div>
      </div>

      <div class="card">
        <h3>Engineering Verdicts &mdash; What These Numbers Actually Tell You <span class="pill pill-primary">Directional Guidance</span></h3>
        <div class="verdict-grid">
          <div class="verdict-item"><b>Fastest logical dump (directory acceptable)</b>Use <code>directory</code> format with <code>-j 2</code> to <code>-j 4</code>. Fastest measured (120&ndash;125s vs 161s+) at the same 650 MB size. Beyond <code>-j 2</code>, diminishing returns appeared (125s &rarr; 120s), indicating I/O or large-table serialization became the bottleneck.</div>
          <div class="verdict-item"><b>Best single portable archive file</b>Use <code>custom</code> format with <code>gzip:5</code> (651 MB) or <code>lz4:5</code> (1.2 GB, faster at 161s) instead of 23&ndash;24 GB uncompressed, while retaining selective &amp; parallel restore via <code>pg_restore -j</code>.</div>
          <div class="verdict-item"><b>Skip maximum compression (-Z 9 / zip 9)</b>Logical <code>-Z 9</code> burned +40% time (257s vs 184s) to save only 19 MB (&lt;3%). Physical <code>zip 9</code> took 46m 56s (~17&times; longer than plain/tar). Stick to <code>gzip:5</code> or <code>lz4:5</code>.</div>
          <div class="verdict-item"><b>Physical incrementals save storage, not wall-clock time</b>Incrementals ran 25&ndash;30% slower than a full backup (207&ndash;212s vs 161&ndash;165s) while writing ~30&times; less data (~1.2 GB vs 37.1 GB). Combine into a full periodically (162s).</div>
        </div>
      </div>
    `;
  }

  /* ── ROUTER ── */
  function parseRoute() {
    const hash = (location.hash || '#home').slice(1);
    const [path] = hash.split('?');
    let [route, sub] = path.split('/');
    // Backwards-compatible route redirects
    if (route === 'knowledge') { route = 'internals'; sub = sub || 'mvcc'; }
    else if (route === 'playground') { route = 'internals'; sub = sub || 'visual'; }
    else if (route === 'recommendations') { route = 'utilities'; sub = sub || 'pgtune'; }
    return { route: route || 'home', sub: sub || null };
  }

  function render() {
    const { route, sub } = parseRoute();
    $$('#mainNav a').forEach((a) => a.classList.toggle('active', a.dataset.route === route));
    STATE.routeState = {};
    const app = $('#app');

    if (route === 'home') app.innerHTML = renderHome();
    else if (route === 'ecosystem') { app.innerHTML = renderEcosystem(); bindEcosystem(sub); }
    else if (route === 'internals') { app.innerHTML = renderInternals(); bindInternals(sub); }
    else if (route === 'benchmarks') app.innerHTML = renderBenchmarks();
    else if (route === 'utilities' && window.PGUtilities) window.PGUtilities.mount(app, sub);
    else if (route === 'careers' && window.PGCareersVenn) window.PGCareersVenn.mount(app);
    else app.innerHTML = renderHome();

    if (!sub) window.scrollTo({ top: 0 });
  }

  loadAllData().then(() => {
    render();
    window.addEventListener('hashchange', render);
  }).catch((err) => {
    $('#app').innerHTML = `<div class="callout err"><b>Could not load Hub datasets:</b> ${esc(err.message)}. Serve this folder over HTTP (e.g. <code>python3 -m http.server 8000</code>).</div>`;
  });
})();
