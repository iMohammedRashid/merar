/* مرر · store pages: home, calendar, team */
(function () {
  'use strict';
  const M = window.Merar, S = M.S, D = M.D, L = M.L, esc = M.esc, bdi = M.bdi, A = M.act, P = M.pages;

  // ================= attendance engine =================
  M.sched = (week, store) => M.get('sched', week, store) || {};
  M.offDay = (emp, week, store) => { const s = M.sched(week, store); return s.offs && s.offs[emp.id] != null ? +s.offs[emp.id] : emp.off; };
  // returns {c, src:'file'|'mark'|'plan', to, in, out}
  M.attOf = (emp, date, store) => {
    const sheet = M.get('att', 'sheet', store);
    const f = sheet && sheet.rows && sheet.rows[emp.id] && sheet.rows[emp.id][date];
    if (f) return { ...f, c: f.code, src: 'file' };
    const wk = M.weekStart(date);
    const mk = (M.sched(wk, store).marks || {})[emp.id];
    const m = mk && mk[date];
    if (m) return { ...(typeof m === 'string' ? { c: m } : m), src: 'mark' };
    return { c: M.dow(date) === M.offDay(emp, wk, store) ? 'OFF' : 'P', src: 'plan' };
  };
  M.shiftCount = (shift, date, store) => {
    let n = 0;
    for (const e of M.roster(store)) {
      const a = M.attOf(e, date, store);
      if (e.shift === shift && a.c === 'P') n++;
      if (a.c === 'MV' && a.to === shift) n++;
    }
    return n;
  };
  M.dayStats = (date, store) => {
    let present = 0, absent = 0, off = 0, leave = 0, sched = 0;
    for (const e of M.roster(store)) {
      const a = M.attOf(e, date, store);
      if (a.c === 'P' || a.c === 'MV') { present++; sched++; }
      else if (a.c === 'A') { absent++; sched++; }
      else if (a.c === 'V') leave++; else off++;
    }
    return { present, absent, off, leave, sched, rate: sched ? Math.round((present / sched) * 100) : null };
  };
  M.belowMin = (date, store) => {
    const c = M.shiftsCfg(store);
    return M.SHIFTS.filter((s) => M.shiftCount(s, date, store) < (+c[s].min || 0));
  };
  M.currentShift = (store) => {
    const c = M.shiftsCfg(store); const now = new Date(); const t = now.getHours() * 60 + now.getMinutes();
    const mins = (h) => { const [a, b] = String(h).split(':').map(Number); return a * 60 + (b || 0); };
    for (const s of M.SHIFTS) { const f = mins(c[s].from), to = mins(c[s].to); if (f < to ? t >= f && t < to : t >= f || t < to) return s; }
    return 'Early';
  };

  // ================= alerts ("المطلوب الحين") =================
  M.certState = (c) => {
    if (!c || c.status === 'none' || !c.status) return 'none';
    if (c.status === 'process') return 'process';
    if (!c.expiry) return 'have';
    const d = M.daysBetween(M.today(), c.expiry);
    return d < 0 ? 'expired' : d <= 30 ? 'soon' : 'valid';
  };
  M.mizanTasks = (store, week) => {
    const out = [];
    for (const s of M.SHIFTS) {
      const w = M.get('mzw', `${week}~${s}`, store);
      if (!w || !w.sent) continue;
      for (const [id, t] of Object.entries(w.tasks || {})) out.push({ ...t, id, shift: s, week });
    }
    return out;
  };
  M.alerts = (store) => {
    const out = [], today = M.today();
    const me = S.me;
    for (const t of M.mizanTasks(store, M.weekStart(today))) {
      if (!t.done && t.due && t.due < today && (me.role !== 'tl' || t.shift === me.shift)) out.push({ sev: 'bad', t: L('مهمة متأخرة', 'Overdue task') + ': ' + t.title, d: M.shiftName(t.shift) + ' · ' + M.fmt(t.due), go: 'mizan' });
    }
    const certs = M.get('cert', 'all', store) || {};
    const names = Object.fromEntries(M.roster(store).map((e) => [e.id, e.name]));
    let exp = 0, soon = 0;
    for (const [id, c] of Object.entries(certs)) { if (!names[id]) continue; const s = M.certState(c); if (s === 'expired') exp++; if (s === 'soon') soon++; }
    if (exp) out.push({ sev: 'bad', t: L(`${exp} شهادة صحية منتهية`, `${exp} health certificates expired`), go: 'team', tab: ['team', 'certs'] });
    if (soon) out.push({ sev: 'warn', t: L(`${soon} شهادة تنتهي خلال شهر`, `${soon} certificates expire within a month`), go: 'team', tab: ['team', 'certs'] });
    const cur = M.currentShift(store);
    const idx = M.SHIFTS.indexOf(cur);
    const prev = M.SHIFTS[(idx + 2) % 3];
    const prevDate = cur === 'Early' ? M.addDays(today, -1) : today;
    if (!M.get('handover', `${prevDate}~${prev}`, store)) out.push({ sev: 'warn', t: L('تسليم ما انكتب', 'Handover not written') + ': ' + M.shiftName(prev), d: M.fmt(prevDate), go: 'ops', tab: ['ops', 'handover'] });
    const temps = M.list('temp', store).filter((r) => r.date === today && r.shift === cur);
    if (!temps.length) out.push({ sev: 'warn', t: L('حرارة ما انسجلت للوردية الحالية', 'Temperature not recorded this shift'), d: M.shiftName(cur), go: 'ops', tab: ['ops', 'temp'] });
    const p = M.cfg('permits', store);
    for (const [k, nm] of [['baladiya', L('تصريح البلدية', 'Municipality permit')], ['civil', L('تصريح الدفاع المدني', 'Civil defense permit')]]) {
      const e = p[k] && p[k].expiry; if (!e) continue; const d = M.daysBetween(today, e);
      if (d < 0) out.push({ sev: 'bad', t: nm + ' ' + L('منتهي', 'expired'), go: 'comp' });
      else if (d <= 30) out.push({ sev: 'warn', t: nm + ' ' + L(`ينتهي بعد ${d} يوم`, `expires in ${d} days`), go: 'comp' });
    }
    const below = M.belowMin(today, store);
    if (below.length) out.push({ sev: 'bad', t: L('تحت الحد الأدنى اليوم', 'Below minimum today') + ': ' + below.map(M.shiftName).join('، '), go: 'team' });
    return out;
  };
  const alertHtml = (list) => list.length ? `<div class="list">${list.map((a) => `<button class="it ${a.sev}" style="text-align:start;cursor:pointer;font:inherit;color:inherit" data-act="goto" data-go="${a.go}" ${a.tab ? `data-tk="${a.tab[0]}" data-tv="${a.tab[1]}"` : ''}><span class="pill ${a.sev}">${a.sev === 'bad' ? L('خطر', 'Risk') : L('انتباه', 'Watch')}</span><span class="b"><b>${esc(a.t)}</b>${a.d ? `<small>${esc(a.d)}</small>` : ''}</span></button>`).join('')}</div>` : M.empty('✓ ' + L('ما فيه شي مطلوب الحين', 'Nothing needs attention'));
  A.goto = (el) => { if (el.dataset.tk) S.tab[el.dataset.tk] = el.dataset.tv; M.go(el.dataset.go); };

  // ================= HOME =================
  P.home = () => {
    const st = S.store, today = M.today();
    const ds = M.dayStats(today, st);
    const below = M.belowMin(today, st);
    const openReq = M.list('request').filter((r) => ['open', 'approved', 'doing'].includes(r.status)).length;
    const c = M.shiftsCfg(st);
    const meters = M.SHIFTS.map((s) => { const n = M.shiftCount(s, today, st), min = +c[s].min || 0; return `<div style="display:grid;grid-template-columns:80px minmax(0,1fr) 64px;gap:10px;align-items:center"><span class="pill sh-${s}">${M.shiftName(s)}</span><div class="meter"><i style="width:${Math.min(100, min ? (n / min) * 100 : 100)}%;background:${n < min ? 'var(--bad)' : `var(--sh-${s[0].toLowerCase()})`}"></i></div><b class="num" style="color:${n < min ? 'var(--bad)' : ''}">${n}/${min}</b></div>`; }).join('');
    return `<section class="hero"><div><h1>${L('أهلًا', 'Hi')} ${bdi(S.me.name.split(' ')[0])}</h1><p>${esc(M.storeName(st))} · ${M.fmt(today, { weekday: 'long', day: 'numeric', month: 'long' })}</p></div>
      <div class="hs"><div><b>${ds.present}</b><small>${L('حاضر', 'Present')}</small></div><div><b>${ds.absent}</b><small>${L('غياب', 'Absent')}</small></div><div><b>${below.length}</b><small>${L('تحت الحد الأدنى', 'Below min')}</small></div><div><b>${openReq}</b><small>${L('طلبات مفتوحة', 'Open requests')}</small></div></div></section>
      <div class="grid g2">
        <div class="card"><div class="card-h"><h2>${L('المطلوب الحين', 'Needs attention now')}</h2></div>${alertHtml(M.alerts(st))}</div>
        <div class="grid" style="align-content:start">
          <div class="card"><div class="card-h"><h2>${L('ورديات اليوم', "Today's shifts")}</h2><span class="grow muted small">${L('حاضر / الحد الأدنى', 'present / min')}</span></div><div class="list" style="gap:12px">${meters}</div></div>
          ${todayNames(st, today)}
          ${attCard()}
        </div>
      </div>`;
  };

  // ---------- today by names: absent, off today, off tomorrow, leaders per shift ----------
  function todayNames(st, today) {
    const R = M.roster(st), tom = M.addDays(today, 1);
    const tag = (e) => (e.role === 'tl' ? ' <span class="pill" style="background:var(--gold);color:#3a2700;font-weight:700">TL</span>' : e.role === 'sl' ? ' <span class="pill" style="background:#e3ddf7;color:#3b2a86;font-weight:700">SL</span>' : '');
    const chip = (e, cls) => `<span class="pill ${cls || ''}">${bdi(e.name)}${tag(e)}</span>`;
    const abs = R.filter((e) => M.attOf(e, today, st).c === 'A');
    const offT = R.filter((e) => { const c = M.attOf(e, today, st).c; return c === 'OFF' || c === 'V'; });
    const offN = R.filter((e) => ['OFF', 'V'].includes(M.attOf(e, tom, st).c));
    const row = (title, list, cls) => `<div><small class="muted">${title} · ${list.length}</small><div class="chips" style="margin-top:4px">${list.length ? list.map((e) => chip(e, cls)).join('') : '<span class="muted small">—</span>'}</div></div>`;
    const leads = M.SHIFTS.map((x) => { const l = R.filter((e) => e.shift === x && e.role === 'tl'); const here = l.filter((e) => ['P', 'MV'].includes(M.attOf(e, today, st).c)); return `<div class="row" style="gap:8px;align-items:center"><span class="pill sh-${x}">${M.shiftName(x)}</span><span class="small">${l.length ? l.map((e) => `${bdi(e.name)}${M.attOf(e, today, st).c === 'P' ? '' : ' <small class="muted">(' + L('مو حاضر', 'not in') + ')</small>'}`).join('، ') : '—'}</span></div>`; }).join('');
    return `<div class="card"><div class="card-h"><h2>${L('اليوم بالأسماء', 'Today by name')}</h2></div><div class="list" style="gap:12px">${row(L('غايبين', 'Absent'), abs, 'bad')}${row(L('أوف اليوم', 'Off today'), offT)}${row(L('أوف بكرة', 'Off tomorrow'), offN)}<div><small class="muted">${L('قادة الفريق', 'Team leaders')}</small><div class="list" style="gap:6px;margin-top:4px">${leads}</div></div></div></div>`;
  }

  // ---------- attendance file ----------
  function attCard() {
    const sheet = M.get('att', 'sheet') || {};
    const link = M.cfg('attlink').url;
    const canUp = M.can('att', 'sheet');
    const sum = sheet.summary;
    return `<div class="card"><div class="card-h"><h2>${L('ملف الحضور', 'Attendance file')}</h2>${sheet.uploaded_at ? `<span class="grow muted small">${L('آخر تحديث', 'Updated')} ${M.ago(sheet.uploaded_at)}</span>` : ''}</div>
      ${link ? `<div class="it"><span>${M.icon('link')}</span><div class="b"><b>${L('الملف مربوط', 'File linked')}</b><small class="ltr" style="word-break:break-all">${esc(link.slice(0, 70))}${link.length > 70 ? '…' : ''}</small></div><a class="btn sm" href="${esc(link)}" target="_blank" rel="noopener">${L('افتح', 'Open')}</a></div>` : ''}
      ${canUp ? `<div class="drop" id="attDrop" tabindex="0" role="button" style="margin-top:10px"><b>${M.icon('up')} ${L('اسحب ملف الحضور هنا أو اضغط للاختيار', 'Drop the attendance file here or tap to choose')}</b><br><small class="muted">Excel (.xlsx) · CSV</small><input type="file" id="attFile" accept=".xlsx,.xls,.csv" hidden></div>
        <div class="row" style="margin-top:10px"><button class="btn sm" data-act="attLink">${M.icon('link')} ${link ? L('تغيير الرابط', 'Change link') : L('ربط رابط الملف مرة وحدة', 'Link the file once')}</button></div>` : `<p class="muted small">${L('المشرف يرفع الملف، وإذا اختلف مع التحضير الملف هو اللي يمشي.', 'The supervisor uploads the file; when it differs from quick attendance, the file wins.')}</p>`}
      ${sum ? `<p class="small" style="margin:10px 0 0">${L('انقرأ', 'Read')} <b>${sum.read}</b> ${L('صف', 'rows')}${sum.added ? ` · ${L('موظفين جدد', 'new staff')} ${sum.added}` : ''}${sum.skipped && sum.skipped.length ? ` · <b style="color:var(--warn)">${sum.skipped.length}</b> ${L('صف ما انقرأ', 'skipped')} <button class="btn ghost sm" data-act="attSkipped">${L('السبب', 'Why')}</button>` : ''}</p>` : ''}
    </div>`;
  }
  P.home_after = (el) => bindDrop(el);
  function bindDrop(el) {
    const drop = el.querySelector('#attDrop'); if (!drop) return;
    const inp = el.querySelector('#attFile');
    drop.onclick = () => inp.click();
    drop.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') inp.click(); };
    drop.ondragover = (e) => { e.preventDefault(); drop.classList.add('over'); };
    drop.ondragleave = () => drop.classList.remove('over');
    drop.ondrop = (e) => { e.preventDefault(); drop.classList.remove('over'); if (e.dataTransfer.files[0]) readAtt(e.dataTransfer.files[0]); };
    inp.onchange = () => inp.files[0] && readAtt(inp.files[0]);
  }
  M.loadXlsx = () => window.XLSX ? Promise.resolve() : new Promise((res, rej) => { const s = document.createElement('script'); s.src = window.MERAR_XLSX_URL || 'vendor/xlsx.full.min.js'; s.onload = res; s.onerror = () => rej(new Error(L('ما قدرت أحمّل قارئ Excel', 'Could not load the Excel reader'))); document.head.appendChild(s); });
  async function readAtt(file) {
    try {
      await M.loadXlsx();
      const buf = await file.arrayBuffer();
      const wb = XLSX.read(buf, { type: 'array', cellDates: true });
      let best = null;
      for (const n of wb.SheetNames) { const rows = XLSX.utils.sheet_to_json(wb.Sheets[n], { header: 1, raw: true, defval: '' }); const r = M.parseAttendance(rows, M.cfg('roster').list || []); if (!best || r.read > best.read) best = r; }
      if (!best || !best.read) { M.toast(L('ما لقيت صفوف حضور في الملف', 'No attendance rows found'), true); return; }
      const old = M.get('att', 'sheet') || {};
      const rows = { ...(old.rows || {}) };
      for (const [id, days] of Object.entries(best.rows)) rows[id] = { ...(rows[id] || {}), ...days };
      if (best.newStaff.length) await M.put('cfg', 'roster', { list: [...(M.cfg('roster').list || []), ...best.newStaff] });
      await M.put('att', 'sheet', { rows: null }, {});
      await M.put('att', 'sheet', { rows, file: file.name, uploaded_at: new Date().toISOString(), summary: { read: best.read, added: best.newStaff.length, skipped: best.skipped.slice(0, 200) } }, { log: L('رفع ملف الحضور', 'uploaded the attendance file') });
      M.toast(L(`انقرأ ${best.read} صف`, `Read ${best.read} rows`));
      M.render();
    } catch (e) { console.error(e); M.toast(M.errText(e), true); }
  }
  A.attSkipped = () => {
    const s = (M.get('att', 'sheet') || {}).summary || {};
    M.dialog({ title: L('صفوف ما انقرأت', 'Skipped rows'), body: `<div class="list">${(s.skipped || []).map((x) => `<div class="it"><span class="pill">${L('صف', 'Row')} ${x.row}</span><div class="b">${esc(x.reason)}</div></div>`).join('')}</div>` });
  };
  A.attLink = () => {
    M.dialog({
      title: L('ربط ملف الحضور', 'Link attendance file'),
      body: `<p class="muted small" style="margin:0">${L('الصق رابط الملف على SharePoint مرة وحدة. الرابط يفتح الملف، وبعدين ترفع النسخة بالسحب (SharePoint يحتاج دخول الشركة).', 'Paste the SharePoint link once. The link opens the file; then drop the downloaded copy here (SharePoint needs company sign-in).')}</p><label class="f">${L('الرابط', 'Link')}<input name="url" class="ltr" value="${esc(M.cfg('attlink').url || '')}"></label>`,
      foot: `<button class="btn" data-close>${L('إلغاء', 'Cancel')}</button><button class="btn pri" id="ok">${L('حفظ', 'Save')}</button>`,
      onOpen: (ov, close) => ov.querySelector('#ok').onclick = async () => { await M.put('cfg', 'attlink', { url: M.form(ov).url || null }); close(); M.render(); },
    });
  };

  // parse a 2D array (rows of cells) into attendance
  M.parseAttendance = (grid, roster) => {
    const norm = (v) => String(v ?? '').trim();
    const toDate = (v) => {
      if (v instanceof Date && !isNaN(v)) return M.iso(new Date(v.getTime() + 12 * 36e5));
      if (typeof v === 'number' && v > 30000 && v < 80000) { const d = new Date(Math.round((v - 25569) * 864e5)); return M.iso(new Date(d.getTime() + 12 * 36e5)); }
      const s = norm(v); let m;
      if ((m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/))) return `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`;
      if ((m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})/))) return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
      if ((m = s.match(/^(\d{1,2})[-\s]([A-Za-z]{3})[A-Za-z]*[-\s,]*(\d{2,4})?$/))) { const mo = 'janfebmaraprmayjunjulaugsepoctnovdec'.indexOf(m[2].toLowerCase()) / 3; if (mo >= 0) { const y = m[3] ? (m[3].length === 2 ? '20' + m[3] : m[3]) : String(new Date().getFullYear()); return `${y}-${String(mo + 1).padStart(2, '0')}-${m[1].padStart(2, '0')}`; } }
      return null;
    };
    const toTime = (v) => {
      if (v instanceof Date && !isNaN(v)) return `${String(v.getHours()).padStart(2, '0')}:${String(v.getMinutes()).padStart(2, '0')}`;
      if (typeof v === 'number' && v >= 0 && v < 1) { const m = Math.round(v * 1440); return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; }
      const m = norm(v).match(/(\d{1,2}):(\d{2})/); return m ? `${m[1].padStart(2, '0')}:${m[2]}` : null;
    };
    const toCode = (v) => {
      const s = norm(v).toLowerCase();
      if (!s) return null;
      if (/^(p|present|حاضر|حضور|w|work)$/.test(s)) return { code: 'P' };
      if (/^(a|ab|absent|غياب|غائب|ns|no show)$/.test(s)) return { code: 'A' };
      if (/^(off|o|rest|wo|أوف|اوف|راحة|do)$/.test(s)) return { code: 'OFF' };
      if (/^(v|vac|vacation|leave|al|sl|ul|إجازة|اجازة|مرضية|hol|ph)$/.test(s)) return { code: 'V' };
      const times = s.match(/\d{1,2}:\d{2}/g);
      if (times) return { code: 'P', in: toTime(times[0]), out: times[1] ? toTime(times[1]) : undefined };
      return undefined;
    };
    const RX = { id: /(emp|employee|staff|badge|login|user ?id|id$|^id|رقم|الرقم|كود)/i, name: /(name|اسم|الموظف)/i, date: /(date|day|تاريخ|اليوم)/i, in: /(in|دخول|حضور|check.?in|clock.?in|first)/i, out: /(out|خروج|انصراف|check.?out|clock.?out|last)/i, status: /(status|code|حالة|الحالة)/i, shift: /(shift|وردية)/i };
    let hi = -1, cols = {};
    for (let r = 0; r < Math.min(15, grid.length); r++) {
      const row = grid[r].map(norm);
      const idc = row.findIndex((c) => RX.id.test(c) && !RX.date.test(c));
      if (idc >= 0) {
        hi = r; cols.id = idc;
        row.forEach((c, i) => { if (i === idc) return; for (const k of ['name', 'date', 'status', 'shift']) if (cols[k] == null && RX[k].test(c)) cols[k] = i; if (cols.in == null && RX.in.test(c) && !RX.name.test(c)) cols.in = i; else if (cols.out == null && RX.out.test(c)) cols.out = i; });
        break;
      }
    }
    const res = { rows: {}, read: 0, skipped: [], newStaff: [] };
    if (hi < 0) { res.skipped.push({ row: 1, reason: L('ما لقيت عمود رقم الموظف', 'No employee number column found') }); return res; }
    const header = grid[hi];
    const dateCols = cols.date == null ? header.map((h, i) => [i, toDate(h)]).filter(([, d]) => d) : [];
    const byId = new Map(roster.map((e) => [String(e.id), e]));
    const byName = new Map(roster.map((e) => [e.name.toLowerCase(), e]));
    const shiftOf = (v) => { const s = norm(v).toLowerCase(); return /early|morn|صباح|^a$/.test(s) ? 'Early' : /late|even|مساء|^b$/.test(s) ? 'Late' : /night|ليل|^c$/.test(s) ? 'Night' : null; };
    const seenNew = new Map();
    for (let r = hi + 1; r < grid.length; r++) {
      const row = grid[r];
      if (!row || row.every((c) => norm(c) === '')) continue;
      const id = norm(row[cols.id]); const name = cols.name != null ? norm(row[cols.name]) : '';
      if (!id) { res.skipped.push({ row: r + 1, reason: L('رقم الموظف فاضي', 'Empty employee number') }); continue; }
      let emp = byId.get(id) || (name && byName.get(name.toLowerCase()));
      if (emp && emp.left) { res.skipped.push({ row: r + 1, reason: L('منقول لستور ثاني', 'Moved to another store') + ` (${id})` }); continue; }
      if (!emp) {
        if (!name) { res.skipped.push({ row: r + 1, reason: L('موظف غير معروف بدون اسم', 'Unknown employee without a name') + ` (${id})` }); continue; }
        emp = seenNew.get(id);
        if (!emp) { emp = { id, name, shift: (cols.shift != null && shiftOf(row[cols.shift])) || 'Early', off: 5, role: 'assoc' }; seenNew.set(id, emp); res.newStaff.push(emp); }
      }
      const put = (date, val) => { (res.rows[emp.id] = res.rows[emp.id] || {})[date] = val; res.read++; };
      if (cols.date != null) {
        const d = toDate(row[cols.date]);
        if (!d) { res.skipped.push({ row: r + 1, reason: L('التاريخ ما انقرأ', 'Unreadable date') }); continue; }
        let v = cols.status != null ? toCode(row[cols.status]) : null;
        const tin = cols.in != null ? toTime(row[cols.in]) : null, tout = cols.out != null ? toTime(row[cols.out]) : null;
        if (!v && tin) v = { code: 'P' };
        if (v === undefined) { res.skipped.push({ row: r + 1, reason: L('الحالة ما انفهمت', 'Unknown status') + `: ${norm(row[cols.status])}` }); continue; }
        if (!v) v = { code: 'A' };
        if (tin) v.in = tin; if (tout) v.out = tout;
        put(d, v);
      } else if (dateCols.length) {
        for (const [i, d] of dateCols) { const v = toCode(row[i]); if (v) put(d, v); }
      } else { res.skipped.push({ row: r + 1, reason: L('ما فيه عمود تاريخ', 'No date column') }); }
    }
    return res;
  };

  // ================= CALENDAR =================
  const CATS = { sale: ['عروض', 'Sale'], visit: ['زيارة', 'Visit'], count: ['جرد', 'Count'], national: ['مناسبة وطنية', 'National'], religious: ['مناسبة دينية', 'Religious'], other: ['أخرى', 'Other'] };
  M.catName = (c) => L(...(CATS[c] || CATS.other));
  const SUGG = () => {
    const y = new Date().getFullYear();
    return [
      { title: 'عروض 11.11', date: `${y}-11-11`, cat: 'sale', sev: 'critical' }, { title: 'عروض 12.12', date: `${y}-12-12`, cat: 'sale', sev: 'critical' },
      { title: 'الجمعة البيضاء', date: `${y}-11-27`, cat: 'sale', sev: 'critical', est: 1 }, { title: 'يوم التأسيس', date: `${y + 1}-02-22`, cat: 'national', sev: 'high' },
      { title: 'بداية رمضان', date: `${y + 1}-02-08`, cat: 'religious', sev: 'high', est: 1 }, { title: 'عيد الفطر', date: `${y + 1}-03-10`, cat: 'religious', sev: 'critical', est: 1 },
      { title: 'عيد الأضحى', date: `${y + 1}-05-17`, cat: 'religious', sev: 'critical', est: 1 }, { title: 'العودة للمدارس', date: `${y + 1}-08-16`, cat: 'sale', sev: 'high', est: 1 },
      { title: 'اليوم الوطني', date: `${y + 1}-09-23`, cat: 'national', sev: 'high' }, { title: 'جرد نصف سنوي', date: `${y + 1}-06-30`, cat: 'count', sev: 'high' },
    ].filter((s) => s.date >= M.today());
  };
  P.cal = () => {
    const today = M.today();
    const ym = S.tab.calMonth || today.slice(0, 7);
    const [y, m] = ym.split('-').map(Number);
    const first = new Date(y, m - 1, 1, 12), days = new Date(y, m, 0).getDate();
    const evs = M.list('event');
    const evOn = (d) => evs.filter((e) => e.date <= d && (e.end || e.date) >= d);
    const sel = S.tab.calDay || today;
    let cells = [0, 1, 2, 3, 4, 5, 6].map((i) => `<div class="dh">${M.dayName(i)}</div>`).join('');
    for (let i = 0; i < first.getDay(); i++) cells += '<div class="cd blank"></div>';
    for (let d = 1; d <= days; d++) {
      const ds = `${ym}-${String(d).padStart(2, '0')}`;
      const low = ds >= M.addDays(today, -14) && ds <= M.addDays(today, 14) ? M.belowMin(ds, S.store).length : 0;
      cells += `<button class="cd ${ds === today ? 'today' : ''} ${ds === sel ? 'sel' : ''}" data-act="calDay" data-d="${ds}"><span class="n">${d}${low ? ` <span class="pill bad" style="font-size:9px;padding:0 5px" data-tip="${L('تحت الحد الأدنى', 'Below minimum')}">!</span>` : ''}</span>${evOn(ds).slice(0, 3).map((e) => `<span class="ev ${e.sev || 'normal'}" data-tip="${esc(e.title)}">${esc(e.title)}</span>`).join('')}</button>`;
    }
    const canEdit = M.can('event');
    const dayEvs = evOn(sel);
    const offs = M.roster().filter((e) => ['OFF', 'V'].includes(M.attOf(e, sel).c));
    const upcoming = evs.filter((e) => (e.end || e.date) >= today).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 6);
    const prevM = M.iso(new Date(y, m - 2, 1)).slice(0, 7), nextM = M.iso(new Date(y, m, 1)).slice(0, 7);
    return `<div class="ph"><div><h1>${new Intl.DateTimeFormat(S.lang === 'en' ? 'en-GB' : 'ar-u-ca-gregory-nu-latn', { month: 'long', year: 'numeric' }).format(first)}</h1><p class="sub">${canEdit ? L('اضغط يوم تشوف تفاصيله أو تضيف حدث', 'Tap a day to see it or add an event') : L('التقويم للعرض، والتعديل يوصلك لحظيًا', 'View only; edits reach you live')}</p></div>
      <div class="row"><button class="btn sm" data-act="calNav" data-m="${prevM}">‹</button><button class="btn sm" data-act="calNav" data-m="${today.slice(0, 7)}">${L('اليوم', 'Today')}</button><button class="btn sm" data-act="calNav" data-m="${nextM}">›</button>${canEdit ? `<button class="btn pri sm" data-act="evAdd" data-d="${sel}">${M.icon('plus')} ${L('حدث', 'Event')}</button>` : ''}</div></div>
      <div class="grid" style="grid-template-columns:minmax(0,2fr) minmax(0,1fr)" id="calGrid">
        <div class="card"><div class="mcal">${cells}</div></div>
        <div class="grid" style="align-content:start">
          <div class="card"><div class="card-h"><h2>${M.fmt(sel, { weekday: 'long', day: 'numeric', month: 'long' })}</h2></div>
            ${dayEvs.length ? `<div class="list">${dayEvs.map((e) => `<div class="it"><span class="pill ${e.sev === 'critical' ? 'bad' : e.sev === 'high' ? 'warn' : 'info'}">${M.catName(e.cat)}</span><div class="b"><b>${esc(e.title)}</b><small>${M.fmt(e.date)}${e.end && e.end !== e.date ? ' – ' + M.fmt(e.end) : ''}</small></div>${canEdit ? `<button class="btn sm" data-act="evAdd" data-id="${e.id}">${L('تعديل', 'Edit')}</button>` : ''}</div>`).join('')}</div>` : `<p class="muted small" style="margin:0">${L('ما فيه أحداث', 'No events')}</p>`}
            <h3 style="margin-top:14px">${L('الحضور المتوقع', 'Expected attendance')}</h3>
            <div class="chips">${M.SHIFTS.map((s) => { const n = M.shiftCount(s, sel), min = +M.shiftsCfg()[s].min; return `<span class="pill ${n < min ? 'bad' : 'sh-' + s}">${M.shiftName(s)} ${n}/${min}</span>`; }).join('')}</div>
            <h3 style="margin-top:14px">${L('أوف وإجازات', 'Off & leave')} (${offs.length})</h3>
            <div class="chips">${offs.map((e) => `<span class="pill sh-${e.shift}">${bdi(e.name)}${e.role === 'tl' ? ' ★' : e.role === 'sl' ? ' ☆' : ''}</span>`).join('') || '—'}</div>
          </div>
          <div class="card"><div class="card-h"><h2>${L('الأحداث الجاية', 'Upcoming')}</h2></div>${upcoming.length ? `<div class="list">${upcoming.map((e) => `<button class="it" style="font:inherit;color:inherit;text-align:start;cursor:pointer" data-act="calDay" data-d="${e.date}"><span class="pill">${M.fmt(e.date, { day: 'numeric', month: 'short' })}</span><span class="b"><b>${esc(e.title)}</b><small>${M.catName(e.cat)}</small></span></button>`).join('')}</div>` : M.empty(L('ما فيه أحداث جاية', 'Nothing upcoming'))}</div>
          ${canEdit ? `<div class="card"><div class="card-h"><h2>${L('اقتراحات جاهزة', 'Suggestions')}</h2></div><div class="list">${SUGG().filter((s) => !evs.some((e) => e.title === s.title && e.date === s.date)).slice(0, 5).map((s, i) => `<div class="it"><div class="b"><b>${esc(s.title)}</b><small>${M.fmt(s.date)} · ${M.catName(s.cat)}${s.est ? ' · ' + L('تاريخ تقريبي', 'estimated') : ''}</small></div><button class="btn sm" data-act="evSug" data-i="${esc(JSON.stringify(s))}">${M.icon('plus')}</button></div>`).join('') || M.empty(L('كل الاقتراحات مضافة', 'All added'))}</div></div>` : ''}
        </div></div>
      <style>@media(max-width:960px){#calGrid{grid-template-columns:minmax(0,1fr)!important}}</style>`;
  };
  A.calNav = (el) => { S.tab.calMonth = el.dataset.m; M.render(); };
  A.calDay = (el) => { S.tab.calDay = el.dataset.d; S.tab.calMonth = el.dataset.d.slice(0, 7); M.render(); };
  A.evSug = async (el) => { const s = JSON.parse(el.dataset.i); delete s.est; await M.put('event', M.uid(), s, { log: L('أضاف حدث', 'added an event') + ': ' + s.title }); M.render(); };
  A.evAdd = (el) => {
    const e = el.dataset.id ? M.list('event').find((x) => x.id === el.dataset.id) : { date: el.dataset.d || M.today(), cat: 'other', sev: 'normal' };
    M.dialog({
      title: el.dataset.id ? L('تعديل حدث', 'Edit event') : L('حدث جديد', 'New event'),
      body: `<label class="f">${L('العنوان', 'Title')}<input name="title" value="${esc(e.title || '')}" placeholder="${L('مثل: عروض 11.11', 'e.g. 11.11 sale')}"></label>
        <div class="row"><label class="f">${L('من', 'From')}<input type="date" name="date" value="${e.date}"></label><label class="f">${L('إلى', 'To')}<input type="date" name="end" value="${e.end || ''}"></label></div>
        <div class="row"><label class="f">${L('التصنيف', 'Category')}<select name="cat">${Object.keys(CATS).map((k) => `<option value="${k}" ${k === e.cat ? 'selected' : ''}>${M.catName(k)}</option>`).join('')}</select></label>
        <label class="f">${L('الأهمية', 'Priority')}<select name="sev"><option value="normal">${L('عادي', 'Normal')}</option><option value="high" ${e.sev === 'high' ? 'selected' : ''}>${L('مهم', 'High')}</option><option value="critical" ${e.sev === 'critical' ? 'selected' : ''}>${L('حرج', 'Critical')}</option></select></label></div>`,
      foot: `${el.dataset.id ? `<button class="btn danger" id="del" style="margin-inline-end:auto">${L('حذف', 'Delete')}</button>` : ''}<button class="btn" data-close>${L('إلغاء', 'Cancel')}</button><button class="btn pri" id="ok">${L('حفظ', 'Save')}</button>`,
      onOpen: (ov, close) => {
        ov.querySelector('#ok').onclick = async () => { const f = M.form(ov); if (!f.title || !f.date) return M.toast(L('اكتب العنوان والتاريخ', 'Enter title and date'), true); if (!f.end) f.end = null; await M.put('event', el.dataset.id || M.uid(), f, { log: L('حفظ حدث', 'saved an event') + ': ' + f.title }); close(); M.render(); };
        const d = ov.querySelector('#del'); if (d) d.onclick = async () => { await M.put('event', el.dataset.id, {}, { deleted: true }); close(); M.render(); };
      },
    });
  };

  // ================= TEAM =================
  P.team = () => {
    const isSup = S.me.role !== 'tl';
    const tabs = [['sched', L('الجدول', 'Schedule')], ['quick', L('التحضير السريع', 'Quick attendance')], ['certs', L('الشهادات الصحية', 'Health certificates')], ['roster', L('الأوف والسب ليدرز', 'Offs & sub-leaders')]];
    if (isSup) tabs.push(['settings', L('الحد الأدنى والأوقات', 'Minimums & times')]);
    const t = M.tab('team', 'sched');
    const body = { sched: schedTab, quick: quickTab, certs: certsTab, roster: rosterTab, settings: settingsTab }[t] || schedTab;
    return `<div class="ph"><div><h1>${L('الفريق', 'Team')}</h1><p class="sub">${M.roster().length} ${L('موظف', 'staff')}</p></div></div>${M.tabs('team', tabs, t)}${body()}`;
  };

  function schedTab() {
    const wk = S.tab.week || M.weekStart();
    const days = [...Array(7)].map((_, i) => M.addDays(wk, i));
    const c = M.shiftsCfg();
    const canEdit = M.can('sched', wk);
    const today = M.today();
    const shf = S.tab.schedShift || (S.me.role === 'tl' ? S.me.shift : 'Early');
    const people = M.roster().filter((e) => e.shift === shf);
    const head = `<tr><th class="stick">${L('الموظف', 'Employee')}</th>${days.map((d) => { const n = M.shiftCount(shf, d), low = n < (+c[shf].min || 0); return `<th class="cnt ${low ? 'low' : ''}" style="text-align:center">${M.dayName(M.dow(d))}<br>${M.fmt(d, { day: 'numeric' })}<br><span data-tip="${L('عدد الحاضرين', 'present count')}">${n}</span></th>`; }).join('')}</tr>`;
    const rows = people.map((e) => `<tr><td class="stick">${canEdit ? `<button class="btn ghost sm" style="padding:0" data-act="offPick" data-e="${esc(e.id)}" data-w="${wk}">${bdi(e.name)}</button>` : bdi(e.name)} ${e.role === 'tl' ? '<span class="pill" style="background:var(--gold);color:#3a2700">TL</span>' : e.role === 'sl' ? '<span class="pill">SL</span>' : ''}<br><small class="muted">${L('أوف', 'Off')}: ${M.dayName(M.offDay(e, wk))}</small></td>${days.map((d) => { const a = M.attOf(e, d); const fut = d > today && a.src === 'plan'; return `<td style="text-align:center"><button class="code ${fut && a.c === 'P' ? 'x' : a.c} ${a.src === 'file' ? 'f' : ''}" ${canEdit ? `data-act="cellPick" data-e="${esc(e.id)}" data-d="${d}"` : 'disabled'} data-tip="${M.codeName(a.c)}${a.to ? ' → ' + M.shiftName(a.to) : ''}${a.src === 'file' ? ' · ' + L('من ملف الحضور', 'from file') : ''}${a.in ? ' · ' + a.in + (a.out ? '–' + a.out : '') : ''}">${a.c === 'MV' ? '→' + (a.to || '')[0] : fut && a.c === 'P' ? '·' : a.c}</button></td>`; }).join('')}</tr>`).join('');
    return `<div class="card"><div class="card-h"><div class="chips">${M.SHIFTS.map((s) => `<button class="chip" data-act="tab" data-key="schedShift" data-v="${s}" aria-pressed="${s === shf}">${M.shiftName(s)}</button>`).join('')}</div>
      <div class="grow row"><button class="btn sm" data-act="weekNav" data-w="${M.addDays(wk, -7)}">‹</button><span class="small">${M.fmt(wk, { day: 'numeric', month: 'short' })} – ${M.fmt(M.addDays(wk, 6), { day: 'numeric', month: 'short' })}</span><button class="btn sm" data-act="weekNav" data-w="${M.addDays(wk, 7)}">›</button></div></div>
      ${people.length ? `<div class="scroll"><table>${head}${rows}</table></div>` : M.empty(L('ما فيه موظفين في هالوردية. أضفهم من تبويب الأوف والسب ليدرز أو ارفع ملف الحضور.', 'No staff in this shift. Add them in Offs & sub-leaders or upload the attendance file.'))}
      <p class="muted small" style="margin:10px 0 0">${L('الرقم فوق كل يوم عدد الحاضرين، ويصير أحمر إذا الوردية تحت الحد الأدنى', 'The number above each day is the present count; red means below minimum')} (${c[shf].min}). ${canEdit ? L('اضغط الخانة تغيّرها، واضغط الاسم تغيّر يوم أوفه لهالأسبوع.', 'Tap a cell to change it; tap a name to change their off day this week.') : ''} ${L('الإطار الأخضر = من ملف الحضور.', 'Green outline = from the file.')}</p></div>`;
  }
  A.weekNav = (el) => { S.tab.week = el.dataset.w; M.render(); };
  A.cellPick = (el) => {
    const id = el.dataset.e, d = el.dataset.d, wk = M.weekStart(d);
    const emp = M.roster().find((x) => x.id === id);
    const opts = [['P', L('حاضر', 'Present')], ['OFF', L('أوف', 'Off')], ['V', L('إجازة', 'Leave')], ['A', L('غياب', 'Absent')]];
    const mv = M.SHIFTS.filter((s) => s !== emp.shift).map((s) => `<button data-act="setMark" data-e="${esc(id)}" data-d="${d}" data-c="MV" data-to="${s}">${L('نقل إلى', 'Move to')} ${M.shiftName(s)}</button>`).join('');
    M.popMenu(el, `<div class="who"><b>${bdi(emp.name)}</b><small>${M.fmt(d)}</small></div>${opts.map(([c, n]) => `<button data-act="setMark" data-e="${esc(id)}" data-d="${d}" data-c="${c}"><span class="code ${c}">${c}</span>${n}</button>`).join('')}${mv}<button data-act="setMark" data-e="${esc(id)}" data-d="${d}" data-c="">${L('رجّع للخطة', 'Back to plan')}</button>`);
    void wk;
  };
  A.setMark = async (el) => {
    const { e, d, c, to } = el.dataset; const wk = M.weekStart(d);
    await M.put('sched', wk, { marks: { [e]: { [d]: c ? (to ? { c, to } : { c }) : null } } }, { log: L('عدّل الجدول', 'edited the schedule') });
    M.render();
  };
  A.offPick = (el) => {
    const { e, w } = el.dataset;
    M.popMenu(el, `<div class="who"><b>${L('يوم الأوف لهالأسبوع', 'Off day this week')}</b></div>${[0, 1, 2, 3, 4, 5, 6].map((i) => `<button data-act="setOff" data-e="${esc(e)}" data-w="${w}" data-i="${i}">${M.dayName(i)}</button>`).join('')}`);
  };
  A.setOff = async (el) => { await M.put('sched', el.dataset.w, { offs: { [el.dataset.e]: +el.dataset.i } }, { log: L('غيّر يوم أوف', 'changed an off day') }); M.render(); };

  function quickTab() {
    const d = S.tab.qDate || M.today();
    const shf = S.tab.qShift || (S.me.role === 'tl' ? S.me.shift : M.currentShift());
    const people = M.roster().filter((e) => e.shift === shf);
    const sheet = M.get('att', 'sheet') || {};
    return `<div class="card"><div class="card-h"><h2>${L('تسجيل حضور الوردية في دقيقة', 'Record the shift in a minute')}</h2></div>
      <div class="row" style="margin-bottom:12px"><label class="f">${L('التاريخ', 'Date')}<input type="date" value="${d}" data-chg="qDate"></label><label class="f">${L('الوردية', 'Shift')}<select data-chg="qShift">${M.SHIFTS.map((s) => `<option value="${s}" ${s === shf ? 'selected' : ''}>${M.shiftName(s)}</option>`).join('')}</select></label></div>
      <p class="muted small" style="margin:0 0 10px">${L('الكل حاضر تلقائيًا، والأوف حسب يومه. غيّر بس اللي يختلف واضغط حفظ. إذا جا ملف الحضور بعدين، الملف هو اللي يمشي.', 'Everyone is present by default and offs follow their day. Change only what differs and save. If the file arrives later, the file wins.')}</p>
      <div class="list" id="qList">${people.map((e) => { const a = M.attOf(e, d); const fromFile = sheet.rows && sheet.rows[e.id] && sheet.rows[e.id][d]; return `<div class="it" data-e="${esc(e.id)}"><div class="b"><b>${bdi(e.name)}</b>${fromFile ? `<small>${L('من ملف الحضور', 'from file')}</small>` : ''}</div><div class="seg">${['P', 'OFF', 'V', 'A'].map((c) => `<button type="button" data-c="${c}" class="${c === 'P' ? 'ok' : c === 'A' ? 'bad' : ''}" aria-pressed="${a.c === c}" ${fromFile ? 'disabled' : ''}>${M.codeName(c)}</button>`).join('')}</div></div>`; }).join('') || M.empty(L('ما فيه موظفين', 'No staff'))}</div>
      ${people.length ? `<div class="row" style="margin-top:12px"><button class="btn pri" data-act="qSave" data-d="${d}">${M.icon('check')} ${L('حفظ التحضير', 'Save attendance')}</button></div>` : ''}</div>`;
  }
  A.qDate = (el) => { S.tab.qDate = el.value; M.render(); };
  A.qShift = (el) => { S.tab.qShift = el.value; M.render(); };
  document.addEventListener('click', (e) => {
    const b = e.target.closest('#qList .seg button'); if (!b || b.disabled) return;
    b.parentElement.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', x === b));
  });
  A.qSave = async (el) => {
    const d = el.dataset.d, wk = M.weekStart(d), marks = {};
    document.querySelectorAll('#qList .it').forEach((it) => { const b = it.querySelector('button[aria-pressed=true]'); if (b && !b.disabled) marks[it.dataset.e] = { [d]: { c: b.dataset.c } }; });
    if (await M.put('sched', wk, { marks }, { log: L('سجّل التحضير', 'recorded attendance') })) M.toast(L('انحفظ التحضير', 'Attendance saved'));
    M.render();
  };

  function certsTab() {
    const certs = M.get('cert', 'all') || {};
    const f = S.tab.certF || 'all';
    const canEdit = M.can('cert', 'all');
    const rows = M.roster().map((e) => ({ e, c: certs[e.id] || {}, s: M.certState(certs[e.id]) }))
      .filter((r) => f === 'all' || ['expired', 'soon', 'none', 'process'].includes(r.s))
      .sort((a, b) => ['expired', 'soon', 'none', 'process', 'have', 'valid'].indexOf(a.s) - ['expired', 'soon', 'none', 'process', 'have', 'valid'].indexOf(b.s));
    const SN = { valid: [L('سارية', 'Valid'), 'ok'], have: [L('سارية', 'Valid'), 'ok'], soon: [L('تنتهي خلال شهر', 'Expires within a month'), 'warn'], expired: [L('منتهية', 'Expired'), 'bad'], process: [L('قيد الإجراء', 'In progress'), 'info'], none: [L('ما فيه', 'None'), 'bad'] };
    const need = rows.filter((r) => ['expired', 'soon', 'none'].includes(r.s));
    return `<div class="card"><div class="card-h"><div class="chips"><button class="chip" data-act="tab" data-key="certF" data-v="all" aria-pressed="${f === 'all'}">${L('الكل', 'All')}</button><button class="chip" data-act="tab" data-key="certF" data-v="need" aria-pressed="${f === 'need'}">${L('يحتاجون إجراء', 'Need action')}</button></div>
      ${f === 'need' && need.length ? `<button class="btn sm grow" data-act="certCopy">${M.icon('copy')} ${L('نسخ القائمة', 'Copy list')}</button>` : ''}</div>
      <div class="scroll"><table><tr><th>${L('الموظف', 'Employee')}</th><th>${L('الوردية', 'Shift')}</th><th>${L('الحالة', 'Status')}</th><th>${L('الانتهاء', 'Expiry')}</th>${canEdit ? '<th></th>' : ''}</tr>
      ${rows.map(({ e, c, s }) => `<tr><td>${bdi(e.name)}</td><td>${M.shiftName(e.shift)}</td><td><span class="pill ${SN[s][1]}">${SN[s][0]}</span></td><td class="num">${c.expiry ? M.fmt(c.expiry, { day: 'numeric', month: 'short', year: 'numeric' }) : '—'}</td>${canEdit ? `<td><button class="btn sm" data-act="certEdit" data-e="${esc(e.id)}">${L('تحديث', 'Update')}</button></td>` : ''}</tr>`).join('')}</table></div>
      <p class="muted small" style="margin:10px 0 0">${L('التنبيه يطلع قبل الانتهاء بشهر.', 'An alert shows one month before expiry.')}</p></div>`;
  }
  A.certCopy = () => {
    const certs = M.get('cert', 'all') || {};
    const lines = M.roster().filter((e) => ['expired', 'soon', 'none'].includes(M.certState(certs[e.id]))).map((e) => `${e.name} (${e.id}) - ${certs[e.id] && certs[e.id].expiry ? certs[e.id].expiry : L('ما فيه', 'none')}`);
    M.copy(lines.join('\n'));
  };
  A.certEdit = (el) => {
    const id = el.dataset.e; const c = (M.get('cert', 'all') || {})[id] || {};
    const emp = M.roster().find((x) => x.id === id);
    M.dialog({
      title: bdi(emp.name),
      body: `<label class="f">${L('الحالة', 'Status')}<select name="status"><option value="have" ${c.status === 'have' ? 'selected' : ''}>${L('عنده شهادة', 'Has certificate')}</option><option value="process" ${c.status === 'process' ? 'selected' : ''}>${L('قيد الإجراء', 'In progress')}</option><option value="none" ${!c.status || c.status === 'none' ? 'selected' : ''}>${L('ما فيه', 'None')}</option></select></label><label class="f">${L('تاريخ الانتهاء', 'Expiry date')}<input type="date" name="expiry" value="${c.expiry || ''}"></label>`,
      foot: `<button class="btn" data-close>${L('إلغاء', 'Cancel')}</button><button class="btn pri" id="ok">${L('حفظ', 'Save')}</button>`,
      onOpen: (ov, close) => ov.querySelector('#ok').onclick = async () => { const f = M.form(ov); await M.put('cert', 'all', { [id]: { status: f.status, expiry: f.expiry || null } }, { log: L('حدّث شهادة صحية', 'updated a health certificate') }); close(); M.render(); },
    });
  };

  function rosterTab() {
    const canEdit = M.can('cfg', 'roster');
    const list = M.cfg('roster').list || [];
    const wk = M.weekStart();
    const plan = M.SHIFTS.map((s) => {
      const leads = list.filter((e) => !e.left && e.shift === s && (e.role === 'tl' || e.role === 'sl'));
      return `<div class="it"><span class="pill sh-${s}">${M.shiftName(s)}</span><div class="b">${leads.map((e) => `${bdi(e.name)} <small>(${e.role.toUpperCase()} · ${L('أوف', 'off')} ${M.dayName(M.offDay(e, wk))})</small>`).join('<br>') || `<small>${L('ما فيه قادة محددين', 'No leaders set')}</small>`}</div></div>`;
    }).join('');
    return `<div class="grid g2"><div class="card"><div class="card-h"><h2>${L('خطة الأوف للأسبوع (القادة والسب ليدرز)', 'Off plan this week (leaders & sub-leaders)')}</h2></div><div class="list">${plan}</div></div>
      <div class="card"><div class="card-h"><h2>${L('قائمة الموظفين', 'Staff list')}</h2>${canEdit ? `<button class="btn sm pri grow" data-act="empEdit">${M.icon('plus')} ${L('موظف', 'Staff')}</button>` : ''}</div>
      <div class="list" style="max-height:520px;overflow:auto">${list.map((e, i) => `<div class="it" style="${e.left ? 'opacity:.55' : ''}"><div class="b"><b>${bdi(e.name)}</b><small><span class="ltr">${esc(e.id)}</span> · ${M.shiftName(e.shift)} · ${L('أوف', 'off')} ${M.dayName(e.off)}${e.role === 'tl' ? ' · TL' : e.role === 'sl' ? ' · SL' : ''}${e.left ? ' · ' + L('انتقل', 'moved') + (e.leftTo ? ' ' + esc(e.leftTo) : '') : ''}</small></div>${canEdit ? `<button class="btn sm" data-act="empEdit" data-i="${i}">${L('تعديل', 'Edit')}</button>` : ''}</div>`).join('') || M.empty(L('ما فيه موظفين بعد', 'No staff yet'))}</div></div></div>`;
  }
  A.empEdit = (el) => {
    const list = [...(M.cfg('roster').list || [])];
    const i = el.dataset.i != null ? +el.dataset.i : -1;
    const e = i >= 0 ? list[i] : { id: '', name: '', shift: 'Early', off: 5, role: 'assoc' };
    M.dialog({
      title: i >= 0 ? L('تعديل موظف', 'Edit staff') : L('موظف جديد', 'New staff'),
      body: `<div class="row"><label class="f">${L('رقم الموظف', 'Employee no.')}<input name="id" class="ltr" value="${esc(e.id)}" ${i >= 0 ? 'readonly' : ''}></label><label class="f">${L('الاسم', 'Name')}<input name="name" value="${esc(e.name)}"></label></div>
        <div class="row"><label class="f">${L('الوردية', 'Shift')}<select name="shift">${M.SHIFTS.map((s) => `<option value="${s}" ${s === e.shift ? 'selected' : ''}>${M.shiftName(s)}</option>`).join('')}</select></label>
        <label class="f">${L('يوم الأوف', 'Off day')}<select name="off">${[0, 1, 2, 3, 4, 5, 6].map((d) => `<option value="${d}" ${+e.off === d ? 'selected' : ''}>${M.dayName(d)}</option>`).join('')}</select></label>
        <label class="f">${L('الدور', 'Role')}<select name="role"><option value="assoc">${L('موظف', 'Associate')}</option><option value="tl" ${e.role === 'tl' ? 'selected' : ''}>${L('قائد وردية', 'Team leader')}</option><option value="sl" ${e.role === 'sl' ? 'selected' : ''}>${L('سب ليدر', 'Sub-leader')}</option></select></label></div>
        ${i >= 0 ? `<label class="f">${L('انتقل لستور ثاني (ينشال من السجل تلقائيًا)', 'Moved to another store (removed automatically)')}<input name="leftTo" value="${esc(e.leftTo || '')}" placeholder="${L('اسم الستور، اتركه فاضي إذا باقي', 'Store name; empty if staying')}"></label>` : ''}`,
      foot: `<button class="btn" data-close>${L('إلغاء', 'Cancel')}</button><button class="btn pri" id="ok">${L('حفظ', 'Save')}</button>`,
      onOpen: (ov, close) => ov.querySelector('#ok').onclick = async () => {
        const f = M.form(ov);
        if (!f.id || !f.name) return M.toast(L('اكتب الرقم والاسم', 'Enter number and name'), true);
        if (i < 0 && list.some((x) => x.id === f.id)) return M.toast(L('الرقم موجود', 'Number exists'), true);
        const n = { ...e, id: f.id, name: f.name, shift: f.shift, off: +f.off, role: f.role };
        if (f.leftTo) { n.left = true; n.leftTo = f.leftTo; } else { delete n.left; delete n.leftTo; }
        if (i >= 0) list[i] = n; else list.push(n);
        await M.put('cfg', 'roster', { list }, { log: L('عدّل قائمة الموظفين', 'edited the staff list') }); close(); M.render();
      },
    });
  };

  function settingsTab() {
    const c = M.shiftsCfg();
    return `<div class="card"><form id="setF"><div class="scroll"><table><tr><th>${L('الوردية', 'Shift')}</th><th>${L('من', 'From')}</th><th>${L('إلى', 'To')}</th><th>${L('الحد الأدنى', 'Minimum')}</th></tr>
      ${M.SHIFTS.map((s) => `<tr><td><span class="pill sh-${s}">${M.shiftName(s)}</span></td><td><input type="time" name="${s}.from" value="${c[s].from}"></td><td><input type="time" name="${s}.to" value="${c[s].to}"></td><td><input type="number" min="0" style="width:80px" name="${s}.min" value="${c[s].min}"></td></tr>`).join('')}</table></div>
      <div class="row" style="margin-top:12px"><label class="f" style="flex:0 1 220px">${L('سقف الأوفر تايم (ساعة بالشهر)', 'Overtime cap (hours / month)')}<input type="number" min="0" name="otCap" value="${c.otCap}"></label><button class="btn pri" type="button" data-act="saveSettings">${L('حفظ', 'Save')}</button></div></form></div>`;
  }
  A.saveSettings = async () => {
    const f = M.form(document.getElementById('setF')); const o = { otCap: +f.otCap || 0 };
    for (const s of M.SHIFTS) o[s] = { from: f[`${s}.from`], to: f[`${s}.to`], min: +f[`${s}.min`] || 0 };
    if (await M.put('cfg', 'shifts', o, { log: L('عدّل إعدادات الورديات', 'edited shift settings') })) M.toast(L('انحفظ', 'Saved'));
  };
})();
