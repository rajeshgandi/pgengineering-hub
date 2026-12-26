/* ═══════════════════════════════════════════════════════════════════════════
   PostgreSQL Engineering Hub — Careers & DBA Evolution Venn Map
   Combines:
     - Interactive 3-Circle Venn / SQL Outer-Join Evolution Map
     - 255 Curated Production Tickets + 42-Day Roadmap + 10-Step Ticket Method
     - O*NET 15-1242.00 Occupational Baseline + Worked DBRE Competency Example
   ═══════════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  const ZONE_META = {
    sre_only:    { label: 'Platform SRE',         short: 'SRE',        color: 'var(--c-violet)',  bg: 'var(--c-violet-bg)',  bd: 'var(--c-violet-bd)' },
    dbre:        { label: 'DBRE (DBA \u2229 SRE)', short: 'DBRE',       color: 'var(--c-cyan)',    bg: 'var(--c-cyan-bg)',    bd: 'var(--c-cyan-bd)' },
    dba:         { label: 'Core DBA',             short: 'DBA',        color: 'var(--c-primary)', bg: 'var(--c-primary-bg)', bd: 'var(--c-primary-bd)' },
    dbe:         { label: 'DBE (Engine Core)',    short: 'DBE',        color: 'var(--c-rose)',    bg: 'var(--c-rose-bg)',    bd: 'var(--c-rose-bd)' },
    devops:      { label: 'DevOps & Cloud DBA',   short: 'DevOps DBA', color: 'var(--c-amber)',   bg: 'var(--c-amber-bg)',   bd: 'var(--c-amber-bd)' },
    devops_only: { label: 'Platform DevOps',      short: 'DevOps',     color: 'var(--c-emerald)', bg: 'var(--c-emerald-bg)', bd: 'var(--c-emerald-bd)' },
  };

  const LEVEL_COLORS = {
    Beginner:     'var(--c-emerald)',
    Intermediate: 'var(--c-amber)',
    Advanced:     '#f97316',
    Production:   'var(--c-rose)',
    Interview:    'var(--c-violet)',
  };

  const LENSES = [
    { id: 'all', label: 'FULL OUTER JOIN', color: 'var(--c-primary)', sql: 'SRE FULL OUTER JOIN DBA FULL OUTER JOIN DEVOPS', text: 'Complete 3-circle ecosystem: Core DBA + DBE anchored at the center, DBA overlaps into SRE (DBRE) & DevOps/Cloud, and pure platform-only outer wings.', active: ['sre_only', 'dbre', 'dba', 'dbe', 'devops', 'devops_only'] },
    { id: 'dba_footprint', label: 'Modern DBA Footprint', color: 'var(--c-primary)', sql: 'CORE_DBA \u222a DBE \u222a (DBA \u2229 SRE) \u222a (DBA \u2229 DEVOPS)', text: 'Highlighting the 17 of 25 domains (68%) a modern PostgreSQL DBA owns: Core DBA, DBE internals, 5 of 9 SRE areas (DBRE), and 4 of 8 DevOps/Cloud areas.', active: ['dbre', 'dba', 'dbe', 'devops'] },
    { id: 'dbre', label: 'DBA \u2229 SRE (DBRE)', color: 'var(--c-cyan)', sql: 'SELECT * FROM dba INNER JOIN sre -- DBRE', text: 'SRE reliability disciplines adopted by DBAs: DB Incident Triage & RCA, HA/Failover Resilience, DB SLOs/RPO/RTO, Capacity/WAL Engineering, and Observability.', active: ['dbre'] },
    { id: 'devops', label: 'DBA \u2229 DevOps & Cloud', color: 'var(--c-amber)', sql: 'SELECT * FROM dba INNER JOIN devops_cloud', text: 'DevOps & Cloud practices adopted by DBAs: AWS RDS/Aurora Ops, DB Scripting & Automation, Fleet Provisioning, and Safe Zero-Downtime Deployments.', active: ['devops'] },
    { id: 'core', label: 'Core DBA + DBE', color: 'var(--c-rose)', sql: 'SELECT * FROM core_dba UNION core_dbe', text: 'Foundational PostgreSQL administration plus deep engine engineering (internals, query planner, architecture).', active: ['dba', 'dbe'] },
    { id: 'platform', label: 'Platform-Only', color: 'var(--c-violet)', sql: '(SRE \u2216 DBA) \u222a (DEVOPS \u2216 DBA)', text: 'Whole-platform SRE & DevOps responsibilities outside DBA ownership (App Error Budgets, Service Mesh, App CI/CD, App K8s, Org-Wide IAM).', active: ['sre_only', 'devops_only'] },
  ];

  const ONET_TASKS = [
    'Modify existing databases or database systems, or direct programmers and analysts to do so.',
    'Plan, coordinate, and implement security measures to protect computer files from damage, changes, or unauthorized disclosure.',
    'Plan and install database software upgrades to improve performance.',
    'Specify which users can access each database segment, and at what level.',
    'Test changes to database applications or systems.',
    'Approve, schedule, and oversee installing and testing new systems and databases.',
    'Develop data models describing data elements and their use.',
    'Evaluate and recommend hardware or software to reach desired database performance.',
  ];

  window.PGCareersVenn = {
    mount(container) {
      const { esc, Drawer, STATE } = window.PGHub;
      const S = STATE.syllabus;
      if (!S) {
        container.innerHTML = '<div class="callout warn">Could not load <code>syllabus_roles.json</code>.</div>';
        return;
      }

      const ZONES = S.model.zones;
      const ACTIVITIES = S.activities;
      const DAYS = S.days;
      const TEMPLATE = S.template;
      let currentLens = 'all';

      const actsForResp = (z, r) => ACTIVITIES.filter((a) => a.maps.some((m) => m.zone === z && m.resp === r));
      const actsForZone = (z) => ACTIVITIES.filter((a) => a.maps.some((m) => m.zone === z));
      const zonePill = (zid, txt) => {
        const m = ZONE_META[zid] || ZONE_META.dba;
        return `<span class="pill" style="color:${m.color};background:${m.bg};border-color:${m.bd}">${esc(txt || m.short)}</span>`;
      };

      const dbreItems = ZONES.dbre.items.length;
      const sreTotal = dbreItems + ZONES.sre_only.items.length;
      const devopsItems = ZONES.devops.items.length;
      const devopsTotal = devopsItems + ZONES.devops_only.items.length;
      const ownedTotal = ZONES.dba.items.length + ZONES.dbe.items.length + dbreItems + devopsItems;
      const allTotal = ownedTotal + ZONES.sre_only.items.length + ZONES.devops_only.items.length;

      function groupedListHtml(rows) {
        const grouped = {};
        rows.forEach((a) => (grouped[a.section] = grouped[a.section] || []).push(a));
        return Object.entries(grouped).map(([sec, arr]) => `
          <div class="d-sec">
            <h4><span>${esc(sec)}</span><span class="pill mono">${arr.length}</span></h4>
            ${arr.map((a) => `
              <button type="button" class="d-act-btn" data-act-id="${a.id}">
                <b>#${String(a.id).padStart(3, '0')} &middot; ${esc(a.title)}</b>
                <span>${esc(a.day)} &middot; ${esc(a.level)} &middot; ${esc(a.session)}</span>
              </button>
            `).join('')}
          </div>
        `).join('');
      }

      function wireDrawerLinks(bodyEl) {
        bodyEl.querySelectorAll('[data-act-id]').forEach((b) => b.addEventListener('click', () => openActivity(Number(b.dataset.actId), false)));
        bodyEl.querySelectorAll('[data-resp-z]').forEach((b) => b.addEventListener('click', () => openResp(b.dataset.respZ, b.dataset.respR, false)));
        bodyEl.querySelectorAll('[data-zone-open]').forEach((b) => b.addEventListener('click', () => openZone(b.dataset.zoneOpen, false)));
      }

      function openResp(zId, rName, reset) {
        const z = ZONES[zId], m = ZONE_META[zId];
        const it = z.items.find((x) => x.name === rName);
        const rows = actsForResp(zId, rName);
        Drawer.open({
          eyebrow: `${z.badge} · RESPONSIBILITY`,
          title: rName,
          subtitle: `${z.title} · ${rows.length} production tickets`,
          accent: m.color,
          html: `<div class="callout" style="margin-bottom:14px">${esc(it ? it.desc : z.subtitle)}</div>${groupedListHtml(rows)}`,
          onMount: wireDrawerLinks,
        }, reset);
      }

      function openZone(zId, reset) {
        const z = ZONES[zId], m = ZONE_META[zId];
        const rows = actsForZone(zId);
        const chips = z.items.map((it) => `<button type="button" class="btn btn-sm" data-resp-z="${zId}" data-resp-r="${esc(it.name)}">${esc(it.name)} <span class="mono" style="color:${m.color}">(${actsForResp(zId, it.name).length})</span></button>`).join('');
        Drawer.open({
          eyebrow: `${z.badge} · FULL ZONE`,
          title: z.title,
          subtitle: `${rows.length} unique tickets across ${z.items.length} responsibilities`,
          accent: m.color,
          html: `<div class="callout">${esc(z.subtitle)}</div><div class="d-sec"><h4>Sub-Responsibilities</h4><div class="pill-row">${chips}</div></div>${groupedListHtml(rows)}`,
          onMount: wireDrawerLinks,
        }, reset);
      }

      function openPlatform(zId, rName, reset) {
        const z = ZONES[zId], m = ZONE_META[zId];
        const it = z.items.find((x) => x.name === rName);
        const rel = (it.related || []).map(([rz, rr]) => `<button type="button" class="btn btn-sm" data-resp-z="${rz}" data-resp-r="${esc(rr)}">${esc(ZONE_META[rz].short)}: ${esc(rr)} (${actsForResp(rz, rr).length})</button>`).join('');
        Drawer.open({
          eyebrow: 'PLATFORM BOUNDARY · OUTSIDE DBA',
          title: rName,
          subtitle: `${z.title} · Outer Wing`,
          accent: m.color,
          html: `
            <div class="callout">${esc(it.desc)}</div>
            <div class="callout warn"><b>Why outside DBA:</b> ${esc(it.whyOutside)}</div>
            <div class="callout info"><b>How DBAs collaborate:</b> ${esc(it.collab)}</div>
            <div class="d-sec"><h4>Adjacent DBA Overlap Areas</h4><div class="pill-row">${rel}</div></div>`,
          onMount: wireDrawerLinks,
        }, reset);
      }

      function openPlatformZone(zId, reset) {
        const z = ZONES[zId], m = ZONE_META[zId];
        const ovId = zId === 'sre_only' ? 'dbre' : 'devops';
        Drawer.open({
          eyebrow: 'OUTER WING · PLATFORM BOUNDARY',
          title: z.title,
          subtitle: `${z.items.length} whole-platform areas outside core DBA scope`,
          accent: m.color,
          html: `
            <div class="callout">${esc(z.subtitle)}</div>
            ${z.items.map((it) => `<div class="kv-item" style="margin-bottom:8px"><b>${esc(it.name)}</b><span>${esc(it.desc)}</span></div>`).join('')}
            <button type="button" class="btn btn-primary" data-zone-open="${ovId}">Explore What DBAs Adopted: ${esc(ZONES[ovId].title)} (${actsForZone(ovId).length} tickets)</button>`,
          onMount: wireDrawerLinks,
        }, reset);
      }

      function openActivity(id, reset) {
        const a = ACTIVITIES.find((x) => x.id === id);
        if (!a) return;
        const primaryZ = a.maps[0] ? a.maps[0].zone : 'dba';
        const chips = a.maps.map((mp) => `<button type="button" class="btn btn-sm" data-resp-z="${mp.zone}" data-resp-r="${esc(mp.resp)}">${esc(ZONE_META[mp.zone].short)} &middot; ${esc(mp.resp)}</button>`).join('');
        Drawer.open({
          eyebrow: `ACTIVITY #${String(a.id).padStart(3, '0')} · ${a.session}`,
          title: a.title,
          subtitle: `${a.day} · ${a.level} · ${a.section}`,
          accent: ZONE_META[primaryZ].color,
          html: `
            <div class="d-sec"><div class="pill-row"><span class="pill"><span class="dot" style="background:${LEVEL_COLORS[a.level] || 'var(--c-primary)'}"></span>${esc(a.level)}</span><span class="pill mono">${esc(a.day)}</span><span class="pill mono">${esc(a.session)}</span><span class="pill">${esc(a.category)}</span></div></div>
            ${a.ticket ? `<div class="d-sec"><h4>Production Ticket</h4><div class="callout warn" style="margin:0">${esc(a.ticket)}</div></div>` : ''}
            <div class="d-sec"><h4>Role &amp; Overlap Mapping</h4><div class="pill-row">${chips}</div></div>
            <div class="d-sec"><h4>10-Step Practice Template</h4><div style="display:grid;gap:6px">${TEMPLATE.map((s) => `<div class="kv-item"><b>${String(s.step).padStart(2, '0')} · ${esc(s.section)}</b><span>${esc(s.description)}</span></div>`).join('')}</div></div>`,
          onMount: wireDrawerLinks,
        }, reset);
      }

      function buildCol(zId, extraCls) {
        const z = ZONES[zId], m = ZONE_META[zId], outside = !z.ownedByDba;
        const pills = z.items.map((it) => outside
          ? `<button type="button" class="resp-pill outside-pill" style="--pill-accent:${m.color}" data-act="outside" data-z="${zId}" data-r="${esc(it.name)}"><span class="resp-pill-text">${esc(it.name)}</span><span class="resp-pill-count">Platform</span></button>`
          : `<button type="button" class="resp-pill" style="--pill-accent:${m.color}" data-act="resp" data-z="${zId}" data-r="${esc(it.name)}"><span class="resp-pill-text">${esc(it.name)}</span><span class="resp-pill-count">${actsForResp(zId, it.name).length}</span></button>`
        ).join('');

        let dbeBox = '';
        if (zId === 'dba') {
          const dbe = ZONES.dbe, dm = ZONE_META.dbe;
          dbeBox = `<div class="dbe-nested">
            <div class="dbe-nested-head">
              <button type="button" class="dbe-nested-btn" data-act="zone" data-z="dbe">${esc(dbe.title)}</button>
              <span class="zone-total" style="color:${dm.color};background:${dm.bg}">${actsForZone('dbe').length} tickets</span>
            </div>
            <div class="resp-stack">${dbe.items.map((it) => `<button type="button" class="resp-pill" style="--pill-accent:${dm.color}" data-act="resp" data-z="dbe" data-r="${esc(it.name)}"><span class="resp-pill-text">${esc(it.name)}</span><span class="resp-pill-count">${actsForResp('dbe', it.name).length}</span></button>`).join('')}</div>
          </div>`;
        }

        return `<div class="zone-col ${extraCls}" data-zones="${zId === 'dba' ? 'dba,dbe' : zId}" style="--zone-accent:${m.color};--zone-bd:${m.bd}">
          <div class="zone-head">
            <span class="zone-badge">${esc(z.badge)}</span>
            <button type="button" class="zone-head-btn" data-act="${outside ? 'outside-zone' : 'zone'}" data-z="${zId}">
              <span class="zone-name">${esc(z.title)}</span>
              <span class="zone-total">${outside ? z.items.length + ' areas' : actsForZone(zId).length + ' tickets'}</span>
            </button>
            <p class="zone-sub">${esc(z.subtitle)}</p>
          </div>
          <div class="resp-stack">${pills}</div>${dbeBox}
        </div>`;
      }

      container.innerHTML = `
        <section class="page-hero">
          <div>
            <div class="eyebrow">PostgreSQL Careers &middot; DBA Evolution &middot; O*NET 15-1242.00</div>
            <h1>Careers &amp; DBA Responsibility Evolution Map</h1>
            <p>Core PostgreSQL DBA anchored at the center &mdash; showing the exact SRE (DBRE) and DevOps/Cloud disciplines modern DBAs have adopted, separated from platform-only work, backed by ${ACTIVITIES.length} production tickets across ${DAYS.length} days.</p>
          </div>
        </section>

        <div class="kpi-grid">
          <div class="kpi" style="--kpi-accent:var(--c-primary)"><div class="kpi-top"><span class="kpi-val">${ACTIVITIES.length}</span><span class="kpi-badge">${DAYS.length} Days</span></div><div class="kpi-label">Production Tickets</div><div class="kpi-sub">Curated across 24 sections</div></div>
          <div class="kpi" style="--kpi-accent:var(--c-primary)"><div class="kpi-top"><span class="kpi-val">${ownedTotal} / ${allTotal}</span><span class="kpi-badge">${Math.round(ownedTotal / allTotal * 100)}%</span></div><div class="kpi-label">Modern DBA Footprint</div><div class="kpi-sub">Core + DBE + SRE/DevOps overlaps</div></div>
          <div class="kpi" style="--kpi-accent:var(--c-cyan)"><div class="kpi-top"><span class="kpi-val">${dbreItems} / ${sreTotal}</span><span class="kpi-badge">${Math.round(dbreItems / sreTotal * 100)}%</span></div><div class="kpi-label">SRE Adopted (DBRE)</div><div class="kpi-sub">${actsForZone('dbre').length} reliability tickets</div></div>
          <div class="kpi" style="--kpi-accent:var(--c-amber)"><div class="kpi-top"><span class="kpi-val">${devopsItems} / ${devopsTotal}</span><span class="kpi-badge">${Math.round(devopsItems / devopsTotal * 100)}%</span></div><div class="kpi-label">DevOps &amp; Cloud Adopted</div><div class="kpi-sub">${actsForZone('devops').length} cloud &amp; automation tickets</div></div>
          <div class="kpi" style="--kpi-accent:var(--c-violet)"><div class="kpi-top"><span class="kpi-val">${ZONES.sre_only.items.length + ZONES.devops_only.items.length}</span><span class="kpi-badge">Boundary</span></div><div class="kpi-label">Platform-Only Areas</div><div class="kpi-sub">Pure App SRE &amp; DevOps</div></div>
        </div>

        <div class="card card-flush">
          <div class="card-head">
            <h3>Interactive Venn &amp; Outer-Join Role Map</h3>
            <div class="seg-bar" id="cLensBar">
              ${LENSES.map((l) => `<button type="button" class="seg-btn ${l.id === 'all' ? 'active' : ''}" style="--seg-color:${l.color}" data-lens="${l.id}"><span class="dot" style="background:currentColor"></span>${esc(l.label)}</button>`).join('')}
            </div>
          </div>
          <div style="padding:10px 20px;background:var(--surface-2);border-bottom:1px solid var(--border);display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;font-size:12px;color:var(--text-2)" id="cLensInsight"></div>
          <div class="venn-stage" id="cVennStage" data-lens="all">
            <svg class="venn-svg-bg" viewBox="0 0 1400 660" preserveAspectRatio="none" aria-hidden="true">
              <defs><clipPath id="hubClipDba"><ellipse cx="700" cy="340" rx="430" ry="302"/></clipPath></defs>
              <ellipse class="venn-shape shape-sre-wing" cx="300" cy="340" rx="286" ry="290" fill="var(--c-violet)" fill-opacity="var(--venn-fill-a)" stroke="var(--c-violet)" stroke-opacity="var(--venn-stroke-a)" stroke-width="1.7" stroke-dasharray="6 5"/>
              <ellipse class="venn-shape shape-devops-wing" cx="1100" cy="340" rx="286" ry="290" fill="var(--c-emerald)" fill-opacity="var(--venn-fill-a)" stroke="var(--c-emerald)" stroke-opacity="var(--venn-stroke-a)" stroke-width="1.7" stroke-dasharray="6 5"/>
              <ellipse class="venn-shape shape-dba-main" cx="700" cy="340" rx="430" ry="302" fill="var(--c-primary)" fill-opacity="0.06" stroke="var(--c-primary)" stroke-opacity="0.6" stroke-width="2.1"/>
              <ellipse class="venn-shape shape-overlap-dbre" cx="300" cy="340" rx="286" ry="290" clip-path="url(#hubClipDba)" fill="var(--c-cyan)" fill-opacity="var(--venn-fill-overlap)" stroke="var(--c-cyan)" stroke-opacity="0.7" stroke-width="2"/>
              <ellipse class="venn-shape shape-overlap-devops" cx="1100" cy="340" rx="286" ry="290" clip-path="url(#hubClipDba)" fill="var(--c-amber)" fill-opacity="var(--venn-fill-overlap)" stroke="var(--c-amber)" stroke-opacity="0.7" stroke-width="2"/>
            </svg>
            <div class="venn-circle-tags" aria-hidden="true">
              <span class="circle-tag left">Circle 1 &middot; SRE Universe</span>
              <span class="circle-tag center">Circle 2 &middot; Modern PostgreSQL DBA Footprint</span>
              <span class="circle-tag right">Circle 3 &middot; DevOps &amp; Cloud Universe</span>
            </div>
            <div class="venn-grid" id="cVennGrid">
              ${buildCol('sre_only', 'is-outside')}
              ${buildCol('dbre', 'is-overlap')}
              ${buildCol('dba', 'is-anchor')}
              ${buildCol('devops', 'is-overlap')}
              ${buildCol('devops_only', 'is-outside')}
            </div>
          </div>
          <div class="coverage-strip">
            <button type="button" class="cov-card" style="--cov-accent:var(--c-cyan)" id="cCovDbre">
              <div class="cov-row"><span>SRE Absorbed by Modern DBA (DBRE)</span><span class="mono" style="color:var(--c-cyan)">${dbreItems}/${sreTotal} (${Math.round(dbreItems / sreTotal * 100)}%) &middot; ${actsForZone('dbre').length} tickets</span></div>
              <div class="cov-track"><div class="cov-fill" style="width:${Math.round(dbreItems / sreTotal * 100)}%"></div></div>
            </button>
            <button type="button" class="cov-card" style="--cov-accent:var(--c-amber)" id="cCovDevops">
              <div class="cov-row"><span>DevOps &amp; Cloud Absorbed by Modern DBA</span><span class="mono" style="color:var(--c-amber)">${devopsItems}/${devopsTotal} (${Math.round(devopsItems / devopsTotal * 100)}%) &middot; ${actsForZone('devops').length} tickets</span></div>
              <div class="cov-track"><div class="cov-fill" style="width:${Math.round(devopsItems / devopsTotal * 100)}%"></div></div>
            </button>
          </div>
        </div>

        <div class="sec-head">
          <div><h2>Database Roles &middot; Field Guide</h2><p>The one question each role keeps asking &mdash; click any card to explore its scope.</p></div>
        </div>
        <div class="guide-grid" id="cGuideGrid">
          ${S.model.fieldGuide.map((g) => {
            const m = ZONE_META[g.zone], out = !ZONES[g.zone].ownedByDba;
            return `<button type="button" class="guide-card" style="--g-accent:${m.color}" data-gz="${g.zone}">
              <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px">
                <b style="font-size:16px;color:${m.color}">${esc(g.role)}</b>
                ${zonePill(g.zone, g.scope)}
              </div>
              <span style="font-size:11px;color:var(--text-muted);margin-bottom:8px">${esc(g.subtitle)}</span>
              <div style="font-size:13px;font-weight:700;margin-bottom:7px">${esc(g.question)}</div>
              <div style="font-size:11.5px;color:var(--text-muted);flex:1"><b>Mindset:</b> ${esc(g.mindset)} &middot; ${esc(g.roots)}</div>
              <div style="margin-top:10px;padding-top:8px;border-top:1px solid var(--border);font-size:11.5px;font-weight:750;color:${m.color}">${out ? `Inspect boundary (${ZONES[g.zone].items.length} areas)` : `Explore ${actsForZone(g.zone).length} mapped tickets`} &rarr;</div>
            </button>`;
          }).join('')}
        </div>

        <div class="card card-flush" id="cSyllabusExplorer" style="margin-bottom:20px">
          <div class="syl-tabs">
            <div class="syl-tab-row" role="tablist">
              <button type="button" class="syl-tab-btn active" data-stab="activities">Activity Browser <span class="pill mono">${ACTIVITIES.length}</span></button>
              <button type="button" class="syl-tab-btn" data-stab="roadmap">42-Day Roadmap <span class="pill mono">${DAYS.length}</span></button>
              <button type="button" class="syl-tab-btn" data-stab="method">10-Step Ticket Method <span class="pill mono">${TEMPLATE.length}</span></button>
            </div>
            <span class="mono" style="font-size:10.5px;color:var(--text-dim);padding-bottom:8px">Source: ${esc(S.sourceWorkbook || 'Production DBA Syllabus')}</span>
          </div>

          <div class="syl-pane active" id="cSylPane-activities">
            <div class="toolbar">
              <div class="search-wrap">
                ${window.PGHub.ICONS.search}
                <input class="input" id="cActSearch" type="search" placeholder="Search 255 activities, production tickets, tools (Patroni, PITR, pgBackRest, Aurora, WAL)...">
              </div>
              <select class="select" id="cActZone">
                <option value="">All Roles &amp; Overlaps</option>
                <option value="dba">Core DBA</option>
                <option value="dbe">DBE (Internals &amp; Tuning)</option>
                <option value="dbre">DBRE (DBA &cap; SRE)</option>
                <option value="devops">DevOps &amp; Cloud DBA (DBA &cap; DevOps)</option>
              </select>
              <select class="select" id="cActLevel">
                <option value="">All 5 Levels</option>
                <option value="Beginner">Beginner</option>
                <option value="Intermediate">Intermediate</option>
                <option value="Advanced">Advanced</option>
                <option value="Production">Production</option>
                <option value="Interview">Interview</option>
              </select>
              <select class="select" id="cActDay"><option value="">All 42 Days</option></select>
              <select class="select" id="cActCat"><option value="">All Categories</option></select>
              <button type="button" class="btn" id="cActReset">Reset</button>
            </div>
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:11px;font-size:12px;color:var(--text-muted)">
              <span id="cActCount"></span>
              <span>Click any activity card to inspect its production ticket and 10-step practice checklist.</span>
            </div>
            <div class="syl-act-grid" id="cActGrid"></div>
            <div style="display:flex;justify-content:center;gap:10px;margin-top:14px" id="cActMore"></div>
          </div>

          <div class="syl-pane" id="cSylPane-roadmap">
            <div id="cRoadmapMount"></div>
          </div>

          <div class="syl-pane" id="cSylPane-method">
            <div class="callout info" style="margin-bottom:14px">${esc(S.templateNote || 'Apply this 10-step production framework to every activity row.')}</div>
            <div class="syl-method-grid">
              ${TEMPLATE.map((st) => `
                <div class="syl-step-card">
                  <div class="syl-step-num">${String(st.step).padStart(2, '0')}</div>
                  <div>
                    <div style="font-size:13px;font-weight:750;margin-bottom:3px">${esc(st.section)}</div>
                    <div style="font-size:12px;color:var(--text-muted);line-height:1.45">${esc(st.description)}</div>
                  </div>
                </div>
              `).join('')}
            </div>
          </div>
        </div>

        <div class="card">
          <h3>Worked Competency Chain &mdash; DBRE &times; &ldquo;Engineer Database Resilience&rdquo; <span class="pill pill-cyan">Competency Map</span></h3>
          <div class="kv-grid" style="margin-top:12px">
            <div class="kv-item"><b>Responsibility</b><span>Engineer database resilience &amp; automated failover</span></div>
            <div class="kv-item"><b>Skills</b><span>PostgreSQL replication, Patroni &amp; quorum, WAL/PITR recovery, incident triage</span></div>
            <div class="kv-item"><b>Technologies</b><span>PostgreSQL, Patroni, HAProxy, etcd, pgBackRest, PgBouncer</span></div>
            <div class="kv-item"><b>Practical Exercises</b><span>Simulate primary failure, verify fencing, measure lag, prove backup restore</span></div>
          </div>
        </div>

        <div class="card">
          <h3>Occupational Baseline &mdash; O*NET 15-1242.00 <span class="pill pill-emerald">U.S. Dept. of Labor &middot; CC BY 4.0</span></h3>
          <p style="font-size:12.5px;color:var(--text-muted);margin:6px 0 12px">
            Instead of scraping LinkedIn (which violates ToS), this Hub anchors general DBA occupational duties to <a href="https://www.onetonline.org/link/summary/15-1242.00" target="_blank" rel="noopener">O*NET 31.0 (SOC 15-1242.00)</a>, licensed CC BY 4.0.
          </p>
          <div class="kv-grid">${ONET_TASKS.map((t, i) => `<div class="kv-item"><b>Task ${i + 1}</b><span>${esc(t)}</span></div>`).join('')}</div>
        </div>
      `;

      function setLens(id) {
        currentLens = id;
        const l = LENSES.find((x) => x.id === id) || LENSES[0];
        container.querySelector('#cVennStage').setAttribute('data-lens', l.id);
        container.querySelectorAll('#cLensBar .seg-btn').forEach((b) => b.classList.toggle('active', b.dataset.lens === l.id));
        container.querySelector('#cLensInsight').innerHTML = `<span>${esc(l.text)}</span><code>${esc(l.sql)}</code>`;
        container.querySelectorAll('#cVennGrid .zone-col').forEach((col) => {
          const zs = col.dataset.zones.split(',');
          const on = zs.some((z) => l.active.includes(z));
          col.classList.toggle('dimmed', !on);
          col.classList.toggle('highlighted', l.id !== 'all' && on);
        });
      }

      container.querySelectorAll('#cLensBar .seg-btn').forEach((b) => b.addEventListener('click', () => setLens(b.dataset.lens)));
      container.querySelectorAll('#cVennGrid [data-act]').forEach((el) => el.addEventListener('click', () => {
        const a = el.dataset.act, z = el.dataset.z, r = el.dataset.r;
        if (a === 'resp') openResp(z, r, true);
        else if (a === 'zone') openZone(z, true);
        else if (a === 'outside') openPlatform(z, r, true);
        else if (a === 'outside-zone') openPlatformZone(z, true);
      }));
      container.querySelectorAll('#cGuideGrid [data-gz]').forEach((el) => el.addEventListener('click', () => {
        const z = el.dataset.gz;
        if (ZONES[z].ownedByDba) openZone(z, true);
        else openPlatformZone(z, true);
      }));
      container.querySelector('#cCovDbre').addEventListener('click', () => { setLens('dbre'); openZone('dbre', true); });
      container.querySelector('#cCovDevops').addEventListener('click', () => { setLens('devops'); openZone('devops', true); });
      setLens('all');

      // ── 3-Tab Production Syllabus Explorer (Activity Browser, 42-Day Roadmap, 10-Step Method) ──
      let actLimit = 36;
      const dayOpts = [...new Set(ACTIVITIES.map((a) => a.day).filter(Boolean))]
        .sort((a, b) => parseInt(a.replace(/\D/g, ''), 10) - parseInt(b.replace(/\D/g, ''), 10));
      dayOpts.forEach((d) => container.querySelector('#cActDay').insertAdjacentHTML('beforeend', `<option value="${esc(d)}">${esc(d)}</option>`));
      [...new Set(ACTIVITIES.map((a) => a.category).filter(Boolean))]
        .forEach((c) => container.querySelector('#cActCat').insertAdjacentHTML('beforeend', `<option value="${esc(c)}">${esc(c)}</option>`));

      function openDay(dayStr) {
        const d = DAYS.find((x) => x.day === dayStr);
        const rows = ACTIVITIES.filter((a) => a.day === dayStr);
        Drawer.open({
          eyebrow: '42-DAY SYLLABUS ROADMAP',
          title: `${dayStr} — ${d ? d.focus : ''}`,
          subtitle: `${rows.length} production tickets scheduled`,
          accent: LEVEL_COLORS[d ? d.level : ''] || 'var(--c-primary)',
          html: `<div class="callout info" style="margin-bottom:14px"><b>${esc(d ? d.level : '')}:</b> ${esc(d ? d.focus : dayStr)}</div>${groupedListHtml(rows)}`,
          onMount: wireDrawerLinks,
        }, true);
      }

      function renderActivities() {
        const q = container.querySelector('#cActSearch').value.trim().toLowerCase();
        const z = container.querySelector('#cActZone').value;
        const lvl = container.querySelector('#cActLevel').value;
        const day = container.querySelector('#cActDay').value;
        const cat = container.querySelector('#cActCat').value;

        const rows = ACTIVITIES.filter((a) => {
          if (z && !a.maps.some((m) => m.zone === z)) return false;
          if (lvl && a.level !== lvl) return false;
          if (day && a.day !== day) return false;
          if (cat && a.category !== cat) return false;
          if (q) {
            const hay = [a.id, a.title, a.ticket, a.section, a.day, a.session, a.category, ...a.maps.map((m) => m.resp)].join(' ').toLowerCase();
            if (!hay.includes(q)) return false;
          }
          return true;
        });

        const showing = rows.slice(0, actLimit);
        container.querySelector('#cActCount').textContent = `Showing ${showing.length} of ${rows.length} matching activities (${ACTIVITIES.length} total)`;
        const grid = container.querySelector('#cActGrid');
        const more = container.querySelector('#cActMore');

        if (!rows.length) {
          grid.innerHTML = '<div style="grid-column:1/-1;text-align:center;padding:24px;color:var(--text-muted)">No activities match these filters.</div>';
          more.innerHTML = '';
          return;
        }

        grid.innerHTML = showing.map((a) => {
          const zs = [...new Set(a.maps.map((m) => m.zone))];
          return `<button type="button" class="syl-act-card" data-act-open="${a.id}">
            <div style="display:flex;justify-content:space-between;gap:8px;align-items:flex-start">
              <b style="font-size:13px;line-height:1.35">${esc(a.title)}</b>
              <span class="mono" style="font-size:10.5px;color:var(--text-dim);flex-shrink:0">#${String(a.id).padStart(3, '0')}</span>
            </div>
            ${a.ticket ? `<div class="syl-act-ticket">${esc(a.ticket)}</div>` : ''}
            <div class="pill-row">
              <span class="pill"><span class="dot" style="background:${LEVEL_COLORS[a.level] || 'var(--c-primary)'}"></span>${esc(a.level)}</span>
              <span class="pill mono">${esc(a.day)} &middot; ${esc(a.session)}</span>
              ${zs.map((zid) => zonePill(zid)).join('')}
            </div>
          </button>`;
        }).join('');

        grid.querySelectorAll('[data-act-open]').forEach((b) => b.addEventListener('click', () => openActivity(Number(b.dataset.actOpen), true)));

        if (rows.length > actLimit) {
          const rem = rows.length - actLimit;
          more.innerHTML = `<button type="button" class="btn btn-sm" id="cMoreBtn">Load 48 More (${rem} left)</button><button type="button" class="btn btn-sm" id="cAllBtn">Show All ${rows.length}</button>`;
          more.querySelector('#cMoreBtn').addEventListener('click', () => { actLimit += 48; renderActivities(); });
          more.querySelector('#cAllBtn').addEventListener('click', () => { actLimit = rows.length; renderActivities(); });
        } else {
          more.innerHTML = '';
        }
      }

      const phases = [
        { title: 'Phase 1 · Foundations & Core Setup (Days 1–7)', level: 'Beginner' },
        { title: 'Phase 2 · PITR, WAL, Replication & Patroni HA (Days 8–16)', level: 'Intermediate' },
        { title: 'Phase 3 · Corruption, Connections, Tuning & Vacuum (Days 17–23)', level: 'Advanced' },
        { title: 'Phase 4 · Incidents, Monitoring, Upgrades, Automation & AWS Cloud (Days 24–31)', level: 'Production' },
        { title: 'Phase 5 · Ticket Marathon, Top 191 Qs & Final Week Mocks (Days 32–42)', level: 'Interview' },
      ];
      const rmMount = container.querySelector('#cRoadmapMount');
      rmMount.innerHTML = phases.map((p) => {
        const items = DAYS.filter((d) => d.level === p.level);
        return `
          <div style="font-size:13px;font-weight:800;margin:0 0 8px;display:flex;align-items:center;gap:8px">
            <span class="dot" style="background:${LEVEL_COLORS[p.level]}"></span>${esc(p.title)}
          </div>
          <div class="syl-days-grid">
            ${items.map((d) => `
              <button type="button" class="syl-day-card" data-day-open="${esc(d.day)}">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:6px">
                  <span class="mono" style="font-size:12px;font-weight:800;color:var(--c-primary)">${esc(d.day)}</span>
                  <span class="pill mono">${d.count} tickets</span>
                </div>
                <span style="font-size:11.5px;color:var(--text-2);line-height:1.35">${esc(d.focus)}</span>
              </button>
            `).join('')}
          </div>`;
      }).join('');
      rmMount.querySelectorAll('[data-day-open]').forEach((b) => b.addEventListener('click', () => openDay(b.dataset.dayOpen)));

      container.querySelectorAll('.syl-tab-btn').forEach((btn) => btn.addEventListener('click', () => {
        const t = btn.dataset.stab;
        container.querySelectorAll('.syl-tab-btn').forEach((b) => b.classList.toggle('active', b.dataset.stab === t));
        container.querySelectorAll('.syl-pane').forEach((p) => p.classList.toggle('active', p.id === 'cSylPane-' + t));
      }));

      ['cActSearch', 'cActZone', 'cActLevel', 'cActDay', 'cActCat'].forEach((id) => {
        const el = container.querySelector('#' + id);
        el.addEventListener(id === 'cActSearch' ? 'input' : 'change', () => { actLimit = 36; renderActivities(); });
      });
      container.querySelector('#cActReset').addEventListener('click', () => {
        container.querySelector('#cActSearch').value = '';
        container.querySelector('#cActZone').value = '';
        container.querySelector('#cActLevel').value = '';
        container.querySelector('#cActDay').value = '';
        container.querySelector('#cActCat').value = '';
        actLimit = 36;
        renderActivities();
      });
      renderActivities();
    }
  };
})();
