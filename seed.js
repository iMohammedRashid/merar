/* مرر · demo data (all names are made up) */
(function () {
  'use strict';
  let s = 7;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const pick = (a) => a[Math.floor(rnd() * a.length)];
  const pad = (n) => String(n).padStart(2, '0');
  const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
  const today = new Date(); today.setHours(12, 0, 0, 0);
  const weekStart = (d) => addDays(d, -d.getDay());

  const FIRST = ['Saeed', 'Ahmed', 'Yousef', 'Ali', 'Hassan', 'Rakan', 'Turki', 'Bader', 'Sultan', 'Nasser', 'Ibrahim', 'Mazen', 'Hamad', 'Salem', 'Faisal', 'Waleed', 'Ziyad', 'Anas', 'Mansour', 'Raed', 'Talal', 'Hani', 'Rayan', 'Adel', 'Sami', 'Jamal', 'Imran', 'Rashid'];
  const LAST = ['Ali', 'Hamdan', 'Saleh', 'Qasim', 'Nabil', 'Habib', 'Younis', 'Karim', 'Amin', 'Fawzi', 'Hakim', 'Jaber', 'Latif', 'Majid', 'Rafiq', 'Shakir'];
  const SH = ['Early', 'Late', 'Night'];

  function accounts() {
    const stores = [
      { code: 'RUH1', name: 'ستور العليا', city: 'Riyadh', active: true },
      { code: 'RUH2', name: 'ستور الملقا', city: 'Riyadh', active: true },
      { code: 'RUH3', name: 'ستور النرجس', city: 'Riyadh', active: true },
    ];
    const m = (emp_id, name, role, store, shift, code) => ({ emp_id, name, role, store, shift, active: true, code, fails: 0 });
    const members = [
      m('9000', 'مدير التجربة', 'mgr', null, null, '1234'),
      m('100', 'Saeed Ali', 'sup', 'RUH1', null, '1111'),
      m('101', 'Khalid Nasser', 'tl', 'RUH1', 'Early', '1111'),
      m('102', 'Fahad Saleh', 'tl', 'RUH1', 'Late', '1111'),
      m('103', 'Majed Omar', 'tl', 'RUH1', 'Night', '1111'),
      m('200', 'Omar Faris', 'sup', 'RUH2', null, '2222'),
      m('201', 'Bandar Ayman', 'tl', 'RUH2', 'Early', '2222'),
      m('300', 'Nawaf Adel', 'sup', 'RUH3', null, '3333'),
    ];
    return { stores, members };
  }

  function docs(db) {
    const out = {};
    const now = new Date().toISOString();
    const put = (store, kind, id, data, by) => { out[`${store}|${kind}|${id}`] = { data, deleted: false, updated_at: now, updated_by: by || 'seed' }; };
    const ws = weekStart(today);
    const wk = iso(ws);
    db.stores.forEach((st, si0) => {
      const si = si0 % 3;
      const S = st.code;
      const quality = [0.96, 0.9, 0.8][si];
      put(S, 'cfg', 'shifts', {
        Early: { from: '07:00', to: '15:00', min: 7 }, Late: { from: '15:00', to: '23:00', min: 7 }, Night: { from: '23:00', to: '07:00', min: 4 }, otCap: 40,
      });
      const roster = [];
      const used = new Set();
      for (let i = 0; i < 24; i++) {
        let nm; do { nm = `${pick(FIRST)} ${pick(LAST)}`; } while (used.has(nm)); used.add(nm);
        const shift = i < 9 ? 'Early' : i < 18 ? 'Late' : 'Night';
        roster.push({ id: `E${si + 1}${pad(i + 1)}`, name: nm, shift, off: i % 7 === 5 ? 6 : (i % 7), role: i % 9 === 0 ? 'tl' : i % 9 === 1 ? 'sl' : 'assoc' });
      }
      put(S, 'cfg', 'roster', { list: roster });
      put(S, 'cfg', 'permits', { baladiya: { expiry: iso(addDays(today, si === 2 ? 12 : 140)) }, civil: { expiry: iso(addDays(today, si === 1 ? 25 : 210)) } });
      const pest = {}; for (let i = 1; i <= 5; i++) { const d = new Date(today.getFullYear(), today.getMonth() - i, 10); if (!(si === 2 && i === 1)) pest[`${d.getFullYear()}-${pad(d.getMonth() + 1)}`] = iso(d); }
      put(S, 'cfg', 'pest', { months: pest });
      // attendance sheet for the last 14 days
      const rows = {};
      roster.forEach((e) => {
        rows[e.id] = {};
        for (let d = 14; d >= 1; d--) {
          const day = addDays(today, -d);
          if (day.getDay() === e.off) { rows[e.id][iso(day)] = { code: 'OFF' }; continue; }
          const r = rnd();
          if (r > quality + 0.03) rows[e.id][iso(day)] = { code: 'A' };
          else if (r > quality) rows[e.id][iso(day)] = { code: 'V' };
          else {
            const base = { Early: 7, Late: 15, Night: 23 }[e.shift];
            const late = rnd() < 0.15 ? Math.floor(rnd() * 25) : 0;
            const ot = rnd() < 0.2 ? Math.floor(rnd() * 3) : 0;
            rows[e.id][iso(day)] = { code: 'P', in: `${pad(base)}:${pad(late)}`, out: `${pad((base + 8 + ot) % 24)}:${pad(Math.floor(rnd() * 10))}` };
          }
        }
      });
      put(S, 'att', 'sheet', { rows, uploaded_at: addDays(today, -1).toISOString(), file: 'attendance.xlsx', summary: { read: roster.length * 14, skipped: [] } });
      // health certificates
      const cert = {};
      roster.forEach((e, i) => {
        const k = i % 8;
        cert[e.id] = k === 0 ? { status: 'none' } : k === 1 ? { status: 'process' } : { status: 'have', expiry: iso(addDays(today, k === 2 ? -5 : k === 3 ? 18 : 90 + i * 9)) };
      });
      put(S, 'cert', 'all', cert);
      // events
      put(S, 'event', 'e1', { title: 'جرد نهاية السنة', date: iso(addDays(today, 9)), end: iso(addDays(today, 10)), cat: 'count', sev: 'high' });
      put(S, 'event', 'e2', { title: 'زيارة المدير الإقليمي', date: iso(addDays(today, 4)), cat: 'visit', sev: 'normal' });
      put(S, 'event', 'e3', { title: 'عروض نهاية الأسبوع', date: iso(addDays(today, 6)), end: iso(addDays(today, 8)), cat: 'sale', sev: 'critical' });
      // operations
      for (let d = 3; d >= 1; d--) {
        SH.forEach((sh, k) => {
          const day = iso(addDays(today, -d));
          put(S, 'handover', `${day}~${sh}`, { date: day, shift: sh, checks: { 1: 'ok', 2: rnd() < 0.2 ? 'bad' : 'ok', 3: 'ok', 4: 'ok', 5: rnd() < 0.15 ? 'bad' : 'ok', 6: 'ok' }, orders: 300 + Math.floor(rnd() * 300), short: Math.floor(rnd() * 6), skip: Math.floor(rnd() * 4), tickets: Math.floor(rnd() * 3), pendingRecv: Math.floor(rnd() * 2), note: '', by: 'TL' });
          [1, 2].forEach((slot) => put(S, 'temp', `${day}~${sh}~${slot}`, { date: day, shift: sh, slot, fridge: +(2 + rnd() * (si === 2 && k === 2 ? 5 : 2.5)).toFixed(1), freezer: +(-21 + rnd() * 3).toFixed(1) }));
        });
      }
      const inc = [['تسريب مكيف عند الثلاجة', 'maint', 'high', 'open'], ['جهاز PDA معطل', 'equip', 'normal', 'solved'], ['تأخر استلام شحنة', 'ops', 'normal', si === 2 ? 'open' : 'solved']];
      inc.slice(0, si + 1).forEach((x, i) => put(S, 'incident', `i${i}`, { title: x[0], type: x[1], sev: x[2], status: x[3], owner: roster[i].name, date: iso(addDays(today, -i - 1)) }));
      put(S, 'request', 'r1', { type: 'equip', title: 'طابعة ملصقات إضافية', details: 'الطابعة الحالية تتعطل وقت الذروة', status: 'open', by: 'Khalid Nasser', date: iso(addDays(today, -2)) });
      if (si !== 1) put(S, 'request', 'r2', { type: 'staff', title: 'موظفين إضافيين للعروض', details: '3 موظفين للوردية المسائية', status: 'approved', by: 'Fahad Saleh', date: iso(addDays(today, -5)), reply: 'تمت الموافقة على 2' });
      put(S, 'zone', 'z1', { name: 'Chilled', owner: roster[2].name });
      put(S, 'zone', 'z2', { name: 'Ambient A', owner: roster[4].name });
      put(S, 'zone', 'z3', { name: 'Receiving', owner: roster[10].name });
      // golden audit
      put(S, 'audit', iso(addDays(today, -6)), { date: iso(addDays(today, -6)), score: [94, 86, 72][si], items: {} });
      put(S, 'audit', iso(addDays(today, -36)), { date: iso(addDays(today, -36)), score: [90, 88, 75][si], items: {} });
      // Mizan plan for this week
      SH.forEach((sh, k) => {
        const tasks = {};
        const T = ['تحديث قائمة التذاكر في ClickUp', 'تسليم Bridges و Root Causes', 'Bin Expiry Check', 'Simple Count للممر 4', 'تسجيل الحرارة مرتين', 'رفع مشاكل الكتالوج'];
        T.forEach((t, i) => {
          const due = iso(addDays(ws, Math.min(i + 1, 4)));
          const done = due < iso(today) ? rnd() < quality : rnd() < 0.3;
          tasks[`t${i}`] = { title: t, due, done, ...(done ? { doneAt: due, evidence: { type: 'note', val: 'تم' } } : {}) };
        });
        put(S, 'mzw', `${wk}~${sh}`, { sent: true, sentAt: ws.toISOString(), tasks });
      });
      put(S, 'note', 'n1', { text: 'الستور ممتاز في الحرارة، يحتاج متابعة في Short.', date: iso(addDays(today, -3)) });
    });
    return out;
  }
  // Trial version: one made-up store per real store name. Nothing here comes from real records.
  const TRIAL = ['QJA8', 'QRA1', 'QRA4', 'QRA5', 'QRA9', 'QRB5', 'QRB6', 'QRB7', 'QRC7', 'QRC8'];
  function trialAccounts() {
    const stores = TRIAL.map((code) => ({ code, name: code, city: 'Riyadh', active: true }));
    const members = [{ emp_id: 'T-MGR', name: 'مدير التجربة', role: 'mgr', store: null, shift: null, active: true, code: '0000', fails: 0 }];
    TRIAL.forEach((c, i) => {
      members.push({ emp_id: `${c}-SUP`, name: `Sup ${c}`, role: 'sup', store: c, shift: null, active: true, code: '0000', fails: 0 });
      ['Early', 'Late', 'Night'].forEach((sh) => members.push({ emp_id: `${c}-TL-${sh[0]}`, name: `TL ${c} ${sh}`, role: 'tl', store: c, shift: sh, active: true, code: '0000', fails: 0 }));
    });
    return { stores, members };
  }
  window.MerarSeed = { accounts, docs, trialAccounts, TRIAL };
})();
