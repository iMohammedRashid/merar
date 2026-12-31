/* مرر · shift handover built around the essentials (SOS/EOS numbers, daily maintenance, ice cream bags)
   with a "send by email" step that produces the same three Excel files the stores already send. */
(function () {
  'use strict';
  const M = window.Merar; if (!M || !M.pages || !M.pages.ops) return;
  const S = M.S, L = M.L, esc = M.esc, bdi = M.bdi, A = M.act;

  const PERF = [['tr', 'Tranship Received'], ['tn', 'Tranship NYS'], ['vr', 'Vendor Received'], ['vn', 'Vendor NYS'], ['sc', 'Shipped to Customer'], ['ls', 'Late Slams']];
  const QUAL = [['cc', 'Cycle Count'], ['bc', 'Total Bin Count'], ['er', 'Expiry Removals']];
  const PACK = [['pbl', 'Paper Bag-L (Carton)'], ['pbm', 'Paper Bag-M (Carton)'], ['stb', 'Seal Tape (Blue) (Roll)'], ['sto', 'Seal Tape (Orange) (Roll)'], ['spoo', 'SPOO Labels (Roll)'], ['icb', 'Ice Cream Bags (Pcs)'], ['gel', 'Gel Pads (Pcs)'], ['bwl', 'Bubble Wraps-L (Carton)'], ['bwm', 'Bubble Wraps-M (Carton)'], ['bws', 'Bubble Wraps-S (Carton)']];
  const MAINT = [
    ['Fire & Emergency', ['Fire extinguishers available & valid', 'Emergency exits clear & unlocked', 'Exit signs visible']],
    ['Electrical & Equipment', ['Lights working', 'No exposed wires', 'Insect killer working', 'AC / ventilation OK', 'Washrooms clean & usable']],
    ['Hygiene', ['Water / soap / tissue available', 'Waste bins covered & emptied', 'No pest activity observed']],
    ['Doors, Locks & Floor', ['Main door lock working', 'Emergency doors open freely', 'Floor clean & non-slippery']],
    ['Storage & Housekeeping', ['Shelves / racks stable', 'No over-stacking', 'Area clean & organized']],
    ['Staff Health & Safety', ['Staff fit for duty', 'PPE used where required', 'No unsafe behavior observed']],
  ];
  const INCID = ['Power outage', 'Internet outage', 'Equipment failure', 'Vandalism'];
  const ITEMS = MAINT.flatMap(([sec, list]) => list.map((t, i) => ({ sec: i ? '' : sec, t })));
  const SHIFT_EN = { Early: 'Morning', Late: 'Evening', Night: 'Night' };
  const MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

  const cur = () => {
    const d = S.tab.hDate || M.today();
    const shf = S.tab.hShift || (S.me.role === 'tl' && S.me.shift ? S.me.shift : M.currentShift());
    return { d, shf, id: `${d}~${shf}` };
  };
  // Filling and sending the handover is the team leader's job. Manager and supervisor only read it.
  const isTL = () => S.me.role === 'tl';
  const hm = (iso) => { const t = new Date(iso); return `${String(t.getHours()).padStart(2, '0')}:${String(t.getMinutes()).padStart(2, '0')}`; };
  const stOf = (h) => (!h || !h.by ? 'none' : !h.sent ? 'saved' : h.saved && h.saved > h.sent.at ? 'edited' : 'sent');
  const stPill = (h) => {
    const st = stOf(h);
    if (st === 'sent') return `<span class="pill ok">${L('أُرسل', 'Sent')} · ${hm(h.sent.at)}</span>`;
    if (st === 'edited') return `<span class="pill warn">${L('عُدّل بعد الإرسال', 'Edited after sending')}</span>`;
    if (st === 'saved') return `<span class="pill warn">${L('محفوظ ولم يُرسل', 'Saved, not sent')}</span>`;
    return `<span class="pill">${L('ما انسجل', 'Not filled')}</span>`;
  };
  const pad = (n) => String(n).padStart(2, '0');
  const parts = (d) => { const [y, m, dd] = d.split('-'); return { y, m, dd }; };
  const mdy = (d) => { const p = parts(d); return `${p.m}-${p.dd}-${p.y}`; };
  const dmy = (d) => { const p = parts(d); return `${p.dd}-${p.m}-${p.y}`; };
  const dateLabel = (d, shf) => {
    if (shf !== 'Night') return mdy(d);
    const n = M.addDays(d, 1), a = parts(d), b = parts(n);
    return a.m === b.m ? `${a.m}-${a.dd}/${b.dd}-${a.y}` : `${mdy(d)}/${mdy(n)}`;
  };
  const timeLabel = (shf) => { const c = M.shiftsCfg(S.store)[shf]; return `${c.from}-${c.to}`; };
  const num = (x) => (x === '' || x == null || isNaN(+x) ? null : +x);

  function hc(d, shf) {
    let planned = 0, actual = 0;
    for (const e of M.roster(S.store)) {
      const a = M.attOf(e, d, S.store);
      if (e.shift === shf) { if (a.c === 'P' || a.c === 'A') planned++; if (a.c === 'P') actual++; }
      if (a.c === 'MV' && a.to === shf) { planned++; actual++; }
    }
    return { planned, actual };
  }

  // ---------- page ----------
  function inp(name, val, dis, extra) { return `<input type="number" inputmode="numeric" min="0" name="${name}" value="${val ?? ''}" ${dis} ${extra || ''}>`; }
  function section(title, body, open) { return `<details class="card" ${open ? 'open' : ''} style="padding:0"><summary style="cursor:pointer;padding:14px 16px;font-weight:700">${title}</summary><div style="padding:0 16px 16px">${body}</div></details>`; }

  function page() {
    const { d, shf, id } = cur();
    const h = M.get('handover', id) || {};
    const canEdit = M.can('handover') && isTL();
    const dis = canEdit ? '' : 'disabled';
    const auto = hc(d, shf);
    const planned = h.planned ?? auto.planned, actual = h.actual ?? auto.actual;
    const eos = h.eos || {}, cm = h.cm || {}, mk = h.mk || {}, mr = h.mr || {}, ma = h.ma || {}, xk = h.xk || {}, xr = h.xr || {};
    const row = ([k, label]) => `<div class="row" style="gap:8px;align-items:flex-end"><label class="f" style="flex:1 1 150px">${label}${inp('e_' + k, eos[k], dis)}</label><label class="f cm${cm[k] ? ' has' : ''}" style="flex:2 1 160px">${L('تعليق', 'Comment')}<input name="c_${k}" value="${esc(cm[k] || '')}" ${dis}></label></div>`;
    const incharge = h.incharge || h.by || S.me.name;
    const head = `<div class="card"><div class="card-h"><h2>${L('تسليم الوردية', 'Shift handover')}</h2></div>
      <div class="row"><label class="f">${L('التاريخ', 'Date')}<input type="date" value="${d}" data-chg="h2Date"></label><label class="f">${L('الوردية', 'Shift')}<select data-chg="h2Shift">${M.SHIFTS.map((s) => `<option value="${s}" ${s === shf ? 'selected' : ''}>${M.shiftName(s)} · ${timeLabel(s)}</option>`).join('')}</select></label></div></div>`;
    const sos = `<div class="row"><label class="f" style="flex:1 1 120px">Planned HC${inp('planned', planned, dis)}</label><label class="f" style="flex:1 1 120px">Actual HC${inp('actual', actual, dis)}</label>
      <label class="f" style="flex:1 1 120px">Transshipment NYS${inp('s_nysT', h.nysT, dis)}</label><label class="f" style="flex:1 1 120px">Vendor NYS${inp('s_nysV', h.nysV, dis)}</label></div>
      <label class="f" style="margin-top:8px">${L('ملاحظة الحضور (مثلاً: واحد أوف)', 'Attendance note')}<input name="hcNote" value="${esc(h.hcNote || '')}" ${dis}></label>
      <p class="muted small" style="margin:6px 0 0">${L('الأعداد تتعبى من جدول الفريق. غيّرها إذا اختلفت.', 'Headcount is filled from the team schedule. Edit if different.')}</p>`;
    const eosHtml = `<div style="text-align:end"><button type="button" class="btn sm" data-act="h2Cm">${S.tab.h2cm ? L('إخفاء التعليقات', 'Hide comments') : L('＋ تعليقات', '+ Comments')}</button></div><h3>Performance</h3><div class="list h2l" style="gap:8px">${PERF.map(row).join('')}</div><h3 style="margin-top:12px">Quality</h3><div class="list h2l" style="gap:8px">${QUAL.map(row).join('')}</div>`;
    const packHtml = `<div class="list h2l" style="gap:8px">${PACK.map(row).join('')}</div>`;
    const maintHtml = `<p class="muted small" style="margin:0 0 8px">${L('كل البنود «تم» من البداية. غيّر بس اللي فيه مشكلة.', 'Every item starts as Done. Change only the exceptions.')}</p><div class="list" style="gap:6px">${ITEMS.map((it, i) => `<div class="row" style="gap:6px;align-items:center">
        <span class="small" style="flex:2 1 200px">${it.sec ? `<b>${it.sec}</b> · ` : ''}${it.t}</span>
        <select name="mk_${i}" style="flex:0 0 96px" ${dis}><option value="ok">✔ Done</option><option value="bad" ${mk[i] === 'bad' ? 'selected' : ''}>${L('مشكلة', 'Issue')}</option></select>
        <input name="mr_${i}" placeholder="${L('ملاحظة', 'Remarks')}" value="${esc(mr[i] || '')}" style="flex:1 1 120px" ${dis}><input name="ma_${i}" placeholder="${L('الإجراء', 'Action taken')}" value="${esc(ma[i] || '')}" style="flex:1 1 120px" ${dis}></div>`).join('')}
      <h3 style="margin-top:10px">Incidents</h3>${INCID.map((t, i) => `<div class="row" style="gap:6px;align-items:center"><span class="small" style="flex:2 1 200px">${t}</span><select name="xk_${i}" style="flex:0 0 96px" ${dis}><option value="">${L('ما صار', 'None')}</option><option value="yes" ${xk[i] === 'yes' ? 'selected' : ''}>${L('صار', 'Yes')}</option></select><input name="xr_${i}" placeholder="${L('ملاحظة', 'Remarks')}" value="${esc(xr[i] || '')}" style="flex:1 1 200px" ${dis}></div>`).join('')}</div>`;
    const bags = (h.bags || []);
    const bagHtml = `<div class="list" style="gap:6px">${bags.length ? bags.map((b, i) => `<div class="it"><span class="pill ${b.a === 'Out' ? 'warn' : 'ok'}">${b.a}</span><div class="b"><b class="ltr" style="text-align:start">#${esc(b.b)}</b><small>${b.o ? esc(b.o) + ' · ' : ''}${new Date(b.t).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</small></div>${canEdit ? `<button type="button" class="btn sm" data-act="h2BagDel" data-i="${i}">×</button>` : ''}</div>`).join('') : `<p class="muted small" style="margin:0">${L('ما انسجل شي بهالوردية.', 'Nothing logged this shift.')}</p>`}</div>
      ${canEdit ? `<div class="row" id="h2bag" style="margin-top:8px;gap:6px;align-items:flex-end"><label class="f" style="flex:0 0 90px">${L('الإجراء', 'Action')}<select name="ba"><option value="Out">Out</option><option value="Return">Return</option></select></label><label class="f" style="flex:1 1 90px">${L('رقم الكيس', 'Bag no.')}<input name="bb" inputmode="numeric"></label><label class="f" style="flex:2 1 140px">Order ID<input name="bo" class="ltr"></label><button type="button" class="btn pri" data-act="h2BagAdd">${M.icon('plus')} ${L('إضافة', 'Add')}</button></div>` : ''}`;
    const recent = M.list('handover').filter((r) => r.date).sort((a, b) => (b.date + b.shift).localeCompare(a.date + a.shift)).slice(0, 8);
    const board = isTL() ? '' : `<div class="card"><div class="card-h"><h2>${L('تسليمات', 'Handovers')} ${M.fmt(d)}</h2><span class="grow muted small">${L('يعبّيها ويرسلها قائد الفريق', 'Filled and sent by the team leader')}</span></div>
      <div class="grid g3" style="gap:10px">${M.SHIFTS.map((x) => {
        const o = M.get('handover', `${d}~${x}`) || {}, e = o.eos || {};
        const bad = Object.values(o.mk || {}).filter(Boolean).length + Object.values(o.xk || {}).filter(Boolean).length;
        const has = !!o.by;
        return `<button type="button" class="sc" data-act="h2Open" data-d="${d}" data-s="${x}" style="flex-direction:column;align-items:stretch;gap:8px;${x === shf ? 'border-color:var(--accent);box-shadow:0 0 0 2px var(--accent-tint)' : ''}">
          <div class="row" style="justify-content:space-between;align-items:center"><span class="pill sh-${x}">${M.shiftName(x)}</span>${stPill(o)}</div>
          <small class="muted">${has ? `${bdi(o.sent ? o.sent.by : o.by)}${o.sent ? ' · ' + hm(o.sent.at) : ''}` : '—'}</small>
          ${has ? `<div class="small">${L('شُحن', 'Shipped')} <b>${e.sc ?? '—'}</b> · HC <b>${o.actual ?? '—'}/${o.planned ?? '—'}</b> · NYS <b>${(o.nysT || 0) + (o.nysV || 0)}</b>${bad ? ` · <b style="color:var(--bad)">${L('ملاحظات', 'Issues')} ${bad}</b>` : ''}</div>` : ''}
        </button>`;
      }).join('')}</div></div>`;
    const banner = canEdit && S.tab.h2wait === id && stOf(h) !== 'sent' ? `<div class="card" style="border:2px solid var(--accent)"><b>${L('انفتح Outlook ونزل الملف.', 'Outlook opened and the file downloaded.')}</b>
      <p class="small" style="margin:6px 0 10px">${L(`الصق النص (Ctrl+V)، أرفق الملف، اختر المرسل ANow.${esc(S.store)}@salasa.co وأرسل. بعدها اضغط «أرسلته» عشان المدير والمشرف يشوفون إنه انرسل.`, `Paste the text (Ctrl+V), attach the file, pick the sender ANow.${esc(S.store)}@salasa.co and send. Then tap “I sent it” so your manager and supervisor can see it.`)}</p>
      <div class="row" style="gap:8px"><button type="button" class="btn pri" data-act="h2Sent">${M.icon('check')} ${L('أرسلته', 'I sent it')}</button><button type="button" class="btn" data-act="h2Skip">${L('لاحقاً', 'Later')}</button></div></div>` : '';
    const cfg = canEdit ? mailCfg() : null;
    const settings = canEdit ? section(L('إعدادات الإيميل (مرة وحدة)', 'Email settings (once)'), `<div class="row" style="gap:10px"><label class="f" style="flex:1 1 220px">${L('إلى', 'To')}<input name="to" class="ltr" value="${esc(cfg.to)}" data-chg="h2Cfg"></label><label class="f" style="flex:1 1 220px">${L('نسخة Cc (افصل بفاصلة)', 'Cc (comma separated)')}<input name="cc" class="ltr" value="${esc(cfg.cc)}" data-chg="h2Cfg"></label></div>
      <div class="row" style="gap:14px;flex-wrap:wrap;margin-top:8px">
        <label class="small"><input type="checkbox" name="sg" data-chg="h2Cfg"${cfg.sg ? ' checked' : ''}> ${L('الاسم والمسمى تحت النص', 'Name and title under the text')}</label>
        <label class="small"><input type="checkbox" name="sn" data-chg="h2Cfg"${cfg.sn ? ' checked' : ''}> ${L('اسم الستور (إذا توقيع Outlook ما فيه)', 'Store name (if your Outlook signature lacks it)')}</label>
        <label class="small"><input type="checkbox" name="xm" data-chg="h2Cfg"${cfg.xm ? ' checked' : ''}> ${L('أرفق الصيانة اليومية', 'Add maintenance checklist')}</label>
        <label class="small"><input type="checkbox" name="xb" data-chg="h2Cfg"${cfg.xb ? ' checked' : ''}> ${L('أرفق أكياس الآيس كريم', 'Add ice cream bags')}</label></div>
      <p class="muted small" style="margin:8px 0 0">${L('تنحفظ على هذا الجهاز. الشعار والعنوان يجون من توقيع Outlook.', 'Saved on this device. The logo and address come from your Outlook signature.')}</p>`, false) : '';
    const rec = `<div class="card"><div class="card-h"><h2>${L('آخر التسليمات', 'Recent handovers')}</h2></div>${recent.length ? `<div class="list">${recent.map((r) => `<button class="it" style="font:inherit;color:inherit;text-align:start;cursor:pointer" data-act="h2Open" data-d="${r.date}" data-s="${r.shift}"><span class="pill sh-${r.shift}">${M.shiftName(r.shift)}</span><div class="b"><b>${M.fmt(r.date)}</b><small>${r.by ? bdi(r.by) : ''}</small></div></button>`).join('')}</div>` : M.empty('—')}</div>`;
    return `<div class="grid" style="gap:12px">${banner}${board}${head}
      <style>#h2F.nocm .cm:not(.has){display:none}#h2F.nocm .h2l{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr))}</style>
      <form id="h2F" onsubmit="return false" class="grid${S.tab.h2cm ? '' : ' nocm'}" style="gap:12px">
        <label class="f card" style="margin:0;padding:14px 16px">${L('مسؤول الوردية', 'Shift incharge')}<input name="incharge" value="${esc(incharge)}" ${dis}></label>
        ${section('SOS', sos, true)}${section('EOS', eosHtml, true)}${section(L('مواد التغليف', 'Packaging materials'), packHtml, false)}
        ${section(L('قائمة الصيانة اليومية', 'Daily maintenance checklist'), maintHtml, false)}
        <label class="f card" style="margin:0;padding:14px 16px">${L('ملاحظات للوردية الجاية', 'Notes for the next shift')}<textarea name="note" ${dis}>${esc(h.note || '')}</textarea></label>
      </form>
      ${section(L('أكياس الآيس كريم (داخل / برا)', 'Ice cream bags (out / return)'), bagHtml, !!(S.tab.h2bags || bags.length))}
      ${settings}
      <div class="row" style="gap:8px;align-items:center;flex-wrap:wrap">${canEdit ? `<button type="button" class="btn pri" data-act="h2Send">${M.icon('link')} ${stOf(h) === 'sent' ? L('إرسال مرة ثانية', 'Send again') : L('حفظ وإرسال بالإيميل', 'Save and email')}</button><button type="button" class="btn" data-act="h2Save">${M.icon('check')} ${L('حفظ فقط', 'Save only')}</button>${canShare() ? `<button type="button" class="btn" data-act="h2Share">${L('مشاركة', 'Share')}</button>` : ''}` : (h.by ? `<button type="button" class="btn" data-act="h2Dl">${M.icon('link')} ${L('تنزيل ملف SOS-EOS', 'Download SOS-EOS file')}</button>` : '')}${stPill(h)}${h.by ? `<span class="muted small">${L('آخر حفظ', 'Last saved by')} ${bdi(h.by)}</span>` : ''}</div>
      ${rec}</div>`;
  }

  // ---------- actions ----------
  A.h2Cm = (el) => {
    S.tab.h2cm = !S.tab.h2cm;
    const f = document.getElementById('h2F'); if (f) f.classList.toggle('nocm', !S.tab.h2cm);
    el.textContent = S.tab.h2cm ? L('إخفاء التعليقات', 'Hide comments') : L('＋ تعليقات', '+ Comments');
  };
  A.h2Date = (el) => { S.tab.hDate = el.value; M.render(); };
  A.h2Shift = (el) => { S.tab.hShift = el.value; M.render(); };
  A.h2Open = (el) => { S.tab.hDate = el.dataset.d; S.tab.hShift = el.dataset.s; M.render(); scrollTo(0, 0); };

  function collect() {
    const f = document.getElementById('h2F'); const v = M.form(f); const { d, shf } = cur();
    const eos = {}, cm = {}, mk = {}, mr = {}, ma = {}, xk = {}, xr = {}, checks = {};
    for (const [k] of [...PERF, ...QUAL, ...PACK]) { eos[k] = num(v['e_' + k]); cm[k] = v['c_' + k] || null; }
    ITEMS.forEach((_, i) => { const bad = v['mk_' + i] === 'bad'; mk[i] = bad ? 'bad' : null; mr[i] = v['mr_' + i] || null; ma[i] = v['ma_' + i] || null; checks[i] = bad ? 'bad' : 'ok'; });
    INCID.forEach((_, i) => { xk[i] = v['xk_' + i] === 'yes' ? 'yes' : null; xr[i] = v['xr_' + i] || null; if (xk[i]) checks['x' + i] = 'bad'; });
    return { date: d, shift: shf, incharge: v.incharge || S.me.name, planned: num(v.planned), actual: num(v.actual), nysT: num(v.s_nysT), nysV: num(v.s_nysV), hcNote: v.hcNote || null, eos, cm, mk, mr, ma, xk, xr, checks, orders: eos.sc, note: v.note || null, by: S.me.name, saved: new Date().toISOString() };
  }

  const norm = (v) => {
    if (v === null || v === undefined || v === '') return undefined;
    if (Array.isArray(v)) return v.map(norm);
    if (typeof v === 'object') { const o = {}; for (const k of Object.keys(v).sort()) { const x = norm(v[k]); if (x !== undefined) o[k] = x; } return Object.keys(o).length ? o : undefined; }
    return v;
  };
  // saves the form only when something changed (or when forced), so re-sending does not flip the status to "edited"
  async function persist(p, force) {
    const { id, shf } = cur();
    const h = M.get('handover', id) || {};
    const dirty = force || !h.by || Object.keys(p).some((k) => k !== 'saved' && k !== 'by' && JSON.stringify(norm(p[k])) !== JSON.stringify(norm(h[k])));
    if (!dirty) return true;
    return M.put('handover', id, p, { log: L('كتب تسليم', 'wrote a handover') + ' · ' + M.shiftName(shf) });
  }
  A.h2Save = async () => {
    if (!isTL()) return;
    if (await persist(collect(), true)) { M.toast(L('انحفظ التسليم', 'Handover saved')); M.render(); }
  };

  A.h2BagAdd = async () => {
    const { id, d, shf } = cur(); const r = document.getElementById('h2bag'); const v = M.form(r);
    if (!v.bb) return M.toast(L('اكتب رقم الكيس', 'Enter the bag number'), true);
    S.tab.h2bags = true;
    const h = M.get('handover', id) || {};
    const bags = [...(h.bags || []), { a: v.ba, t: new Date().toISOString(), b: v.bb, o: v.bo || '' }];
    if (await M.put('handover', id, { date: d, shift: shf, bags })) M.render();
  };
  A.h2BagDel = async (el) => {
    S.tab.h2bags = true;
    const { id } = cur(); const h = M.get('handover', id) || {};
    const bags = (h.bags || []).filter((_, i) => i !== +el.dataset.i);
    if (await M.put('handover', id, { bags })) M.render();
  };

  // ---------- Excel files ----------
  function head(ws, h, d, shf, name) {
    return [['Store', S.store, 'Shift', timeLabel(shf), 'Date', `(${dateLabel(d, shf)})`], [`Shift Incharge: ( ${name} )`]];
  }
  function sheetOf(rows, widths, fmt) {
    const ws = XLSX.utils.aoa_to_sheet(rows, { cellDates: true });
    ws['!cols'] = widths.map((w) => ({ wch: w }));
    if (fmt) for (const [a, z] of Object.entries(fmt)) if (ws[a]) ws[a].z = z;
    return ws;
  }
  function toFile(wb, name) { const buf = XLSX.write(wb, { bookType: 'xlsx', type: 'array', cellDates: true }); return new File([buf], name, { type: MIME }); }

  function bagLog() {
    return M.list('handover').flatMap((r) => r.bags || []).filter((b) => b.t).sort((a, b) => a.t.localeCompare(b.t));
  }
  function buildFiles(d, shf, extras) {
    extras = extras || { maint: true, bags: true };
    const h = M.get('handover', `${d}~${shf}`) || {};
    const name = (h.incharge || h.by || S.me.name || '').toString();
    const eos = h.eos || {}, cm = h.cm || {};
    const en = SHIFT_EN[shf];
    const hdr = head(null, h, d, shf, name);
    const z = (x) => (x == null ? 0 : x);
    // SOS + EOS
    const planned = z(h.planned), actual = z(h.actual);
    const sos = [['SOS'], ...hdr, ['Planned HC', planned], ['Actual HC', actual, h.hcNote || ''], ['Attendance%', planned ? actual / planned : 0], ['Transshipment NYS', z(h.nysT)], ['Vendor NYS', z(h.nysV)]];
    const eosRows = [[`EOS`], ...hdr, ['Metric', '', 'Actuals', 'Comments']];
    const addGroup = (title, list) => list.forEach(([k, label], i) => eosRows.push([i ? '' : title, label, z(eos[k]), cm[k] || '']));
    addGroup('Performance', PERF); addGroup('Quality', QUAL); addGroup('Packaging Materials', PACK);
    const wb1 = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb1, sheetOf(eosRows, [22, 26, 12, 40]), 'EOS');
    XLSX.utils.book_append_sheet(wb1, sheetOf(sos, [22, 12, 30, 22, 8, 16], { B6: '0%' }), 'SOS');
    // maintenance
    const who = name.split(' ')[0].toUpperCase();
    const mk = h.mk || {}, mr = h.mr || {}, ma = h.ma || {};
    const mRows = [['Section', 'Item', 'Done (✔)', 'Remarks', 'Action Taken', 'Checked By']];
    ITEMS.forEach((it, i) => mRows.push([it.sec, it.t, mk[i] === 'bad' ? 'Issue' : 'Done (✔)', mr[i] || '', ma[i] || '', who]));
    INCID.forEach((t, i) => mRows.push([i ? '' : 'Incidents (Power outage, Internet outage, Equipment failure, Vandalism)', t, (h.xk || {})[i] === 'yes' ? 'Yes' : '', (h.xr || {})[i] || '', '', (h.xk || {})[i] === 'yes' ? who : '']));
    const wb2 = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb2, sheetOf(mRows, [60, 34, 12, 24, 24, 16]), 'Daily Maintenance Checklist');
    // ice cream bags
    const log = bagLog();
    const total = Math.max(40, ...log.map((b) => +b.b || 0));
    const last = {};
    log.forEach((b) => { last[b.b] = b; });
    const outN = Object.values(last).filter((b) => b.a === 'Out').length;
    const bRows = [['Action', 'Timestamp', 'Unsalted Bag Barcode', 'Order ID', '', 'BAG TRACKING SUMMARY']];
    const side = [[`Bags OUT: ${outN}`], [`Bags IN STOCK: ${total - outN}`], [`Total Bags: ${total}`], [''], ['DETAILED BAG STATUS'], ['Bag Number', 'Status', 'Last Action', 'Order ID']];
    for (let i = 1; i <= total; i++) { const b = last[String(i)]; side.push([i, b && b.a === 'Out' ? 'OUT' : 'IN STOCK', b ? new Date(b.t) : '', b && b.a === 'Out' ? b.o || '' : '']); }
    const n = Math.max(log.length, side.length);
    for (let i = 0; i < n; i++) {
      const b = log[i];
      bRows.push([b ? b.a : '', b ? new Date(b.t) : '', b ? (+b.b || b.b) : '', b ? b.o || '' : '', '', ...(side[i] || [])]);
    }
    const bws = sheetOf(bRows, [10, 20, 20, 24, 3, 18, 12, 18, 24]);
    for (const a of Object.keys(bws)) if (/^B\d+$/.test(a) && bws[a].t === 'd') bws[a].z = 'yyyy-mm-dd hh:mm';
    for (const a of Object.keys(bws)) if (/^H\d+$/.test(a) && bws[a].t === 'd') bws[a].z = 'yyyy-mm-dd hh:mm';
    const wb3 = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb3, bws, 'Sheet1');
    const out = [toFile(wb1, `Shift ${en} SOS-EOS report ${dmy(d)}.xlsx`)];
    if (extras.maint) out.push(toFile(wb2, `Daily Maintenance Checklist ${en} shift ${dmy(d)}.xlsx`));
    if (extras.bags) out.push(toFile(wb3, `Ice Cream Bag Tracking (${dmy(d)}).xlsx`));
    return out;
  }

  M.handoverFiles = buildFiles;
  M.handoverStatus = (h) => stOf(h);

  // ---------- email ----------
  const downloadFiles = (fs) => fs.forEach((f, i) => setTimeout(() => { const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 3000); }, i * 400));
  const lsGet = (k, def) => { try { return localStorage.getItem(k) || def; } catch (e) { return def; } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };
  const lsOpt = () => { try { return JSON.parse(localStorage.getItem('merar.mailopt') || '{}'); } catch (e) { return {}; } };
  function mailText(d, shf, to, opt) {
    opt = opt || {};
    const h = M.get('handover', `${d}~${shf}`) || {};
    const name = (opt.name || h.incharge || h.by || S.me.name || '').toString().toUpperCase();
    const sn = M.storeName(S.store);
    const store = sn && sn !== S.store ? `${S.store} (${String(sn).toUpperCase()})` : S.store;
    const dl = dateLabel(d, shf);
    const word = shf === 'Night' ? 'night' : shf === 'Early' ? 'morning' : 'late';
    const subject = `${S.store} SOS-EOS report for ${word[0].toUpperCase() + word.slice(1)} shift ${dl}`;
    const lines = [`Dear @${to}`, '', `Please find the attached SOS-EOS report for the ${word} shift on (${dl}) for your reference.`, '', 'BEST REGARDS,'];
    const sig = [];
    if (opt.sg !== false) sig.push(name, 'TEAM LEADER, SALASA');
    if (opt.sn) sig.push('', store);
    const body = lines.concat(sig.length ? ['', ''].concat(sig) : []).join('\n');
    const e = (x) => String(x).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const F = "font-family:Aptos,Calibri,'Segoe UI',Arial,sans-serif;color:#1b1b1b;font-size:12pt;line-height:1.5";
    const html = `<div style="${F}">`
      + `<p style="margin:0 0 14px"><b>Dear @${e(to)}</b></p>`
      + `<p style="margin:0 0 14px">Please find the attached SOS-EOS report for the <b>${word} shift</b> on <b>(${e(dl)})</b> for your reference.</p>`
      + `<p style="margin:0 0 18px">BEST REGARDS,</p>`
      + (opt.sg !== false ? `<div style="border-left:3px solid #00a65a;padding:2px 0 2px 12px;margin:0 0 6px"><div style="font-size:13pt;font-weight:bold;letter-spacing:.3px">${e(name)}</div><div style="font-size:10pt;color:#555;letter-spacing:.8px">TEAM LEADER, SALASA</div>${opt.sn ? `<div style="font-size:11pt;font-weight:bold;margin-top:8px">${e(store)}</div>` : ''}</div>` : (opt.sn ? `<div style="font-size:11pt;font-weight:bold">${e(store)}</div>` : ''))
      + `</div>`;
    return { subject, body, html };
  }
  async function copyRich(html, text) {
    try {
      if (!(navigator.clipboard && window.ClipboardItem && navigator.clipboard.write)) return false;
      await navigator.clipboard.write([new ClipboardItem({ 'text/html': new Blob([html], { type: 'text/html' }), 'text/plain': new Blob([text], { type: 'text/plain' }) })]);
      return true;
    } catch (e) { return false; }
  }
  const mailCfg = () => {
    const o = lsOpt();
    return { to: lsGet('merar.mailto.' + S.store, `${String(S.store).toLowerCase()}-anow@amazon.com`), cc: lsGet('merar.mailcc.' + S.store, ''), sg: o.sg !== false, sn: !!o.sn, xm: !!o.xm, xb: !!o.xb };
  };
  const canShare = () => { try { return !!(navigator.canShare && navigator.canShare({ files: [new File(['x'], 'x.xlsx', { type: MIME })] })); } catch (e) { return false; } };
  const fail = (e) => { if (e && e.name === 'AbortError') return; console.error(e); M.toast(M.errText ? M.errText(e) : String(e), true); };
  // settings are remembered on this device, so the daily flow is one button
  A.h2Cfg = (el) => {
    if (el.name === 'to' || el.name === 'cc') lsSet(`merar.mail${el.name}.${S.store}`, el.value.trim());
    else { const o = lsOpt(); o[el.name] = el.checked; lsSet('merar.mailopt', JSON.stringify(o)); }
  };
  // one tap: save, copy the formatted text, open a new Outlook message with To / Cc / Subject, download the file
  A.h2Send = async () => {
    if (!isTL()) return;
    const { d, shf, id } = cur(), cfg = mailCfg(), p = collect();
    const t = mailText(d, shf, cfg.to, { sg: cfg.sg, sn: cfg.sn, name: p.incharge });
    const saving = persist(p);
    try {
      const copied = await copyRich(t.html, t.body);
      const q = [`to=${encodeURIComponent(cfg.to)}`]; if (cfg.cc) q.push(`cc=${encodeURIComponent(cfg.cc)}`); q.push(`subject=${encodeURIComponent(t.subject)}`); if (!copied) q.push(`body=${encodeURIComponent(t.body)}`);
      window.open(`https://outlook.office.com/mail/deeplink/compose?${q.join('&')}`, '_blank', 'noopener');
      if (!(await saving)) return;
      S.tab.h2wait = id; M.render();
      await M.loadXlsx(); downloadFiles(buildFiles(d, shf, { maint: cfg.xm, bags: cfg.xb }));
    } catch (e) { fail(e); }
  };
  A.h2Share = async () => {
    if (!isTL()) return;
    const { d, shf, id } = cur(), cfg = mailCfg(), p = collect();
    try {
      if (!(await persist(p))) return;
      await M.loadXlsx();
      const t = mailText(d, shf, cfg.to, { sg: cfg.sg, sn: cfg.sn, name: p.incharge });
      await navigator.share({ files: buildFiles(d, shf, { maint: cfg.xm, bags: cfg.xb }), title: t.subject, text: `${cfg.to}\n\n${t.body}` });
      S.tab.h2wait = id; M.render();
    } catch (e) { fail(e); }
  };
  A.h2Sent = async () => {
    const { id, d, shf } = cur(), cfg = mailCfg();
    const t = mailText(d, shf, cfg.to, { sg: cfg.sg, sn: cfg.sn });
    if (await M.put('handover', id, { sent: { at: new Date().toISOString(), by: S.me.name, to: cfg.to, subject: t.subject } }, { log: L('أرسل التسليم', 'sent the handover') + ' · ' + M.shiftName(shf) })) {
      S.tab.h2wait = null; M.toast(L('انسجل إنه انرسل', 'Marked as sent')); M.render();
    }
  };
  A.h2Skip = () => { S.tab.h2wait = null; M.render(); };
  // managers and supervisors can pull the same SOS-EOS file the team leader sends
  A.h2Dl = async () => {
    try { const { d, shf } = cur(); await M.loadXlsx(); downloadFiles(buildFiles(d, shf, { maint: false, bags: false })); } catch (e) { M.toast(M.errText ? M.errText(e) : String(e), true); }
  };

  // ---------- plug into Operations: replace the handover tab body ----------
  const ops = M.pages.ops;
  M.pages.ops = function () {
    const html = ops.apply(this, arguments);
    if (M.tab('ops', 'handover') !== 'handover') return html;
    const i = html.indexOf('class="tabs"'); if (i < 0) return html;
    const j = html.indexOf('</div>', i);
    return html.slice(0, j + 6) + page();
  };
})();
