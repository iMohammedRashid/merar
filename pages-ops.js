/* مرر · operations, compliance & golden audit, Mizan */
(function () {
  'use strict';
  const M = window.Merar, S = M.S, L = M.L, esc = M.esc, bdi = M.bdi, A = M.act, P = M.pages;

  // ================= OPERATIONS =================
  const CHECKS = () => [L('حرارة الثلاجة والفريزر', 'Fridge & freezer temperature'), L('منطقة الاستلام (3 طبليات أو أقل)', 'Receiving area (3 pallets or fewer)'), L('أجهزة PDA مشحونة وشغالة', 'PDAs charged & working'), L('النظافة والممرات', 'Cleanliness & aisles'), L('الصلاحية و FEFO', 'Expiry & FEFO'), L('السلامة ومخارج الطوارئ', 'Safety & emergency exits')];
  const RTYPES = { equip: ['معدات', 'Equipment'], staff: ['موظفين', 'Staff'], supplies: ['مستلزمات', 'Supplies'], maint: ['صيانة', 'Maintenance'], system: ['نظام', 'System'], other: ['أخرى', 'Other'] };
  const RSTAT = { open: ['مفتوح', 'Open', 'warn'], approved: ['موافق عليه', 'Approved', 'info'], doing: ['قيد التنفيذ', 'In progress', 'info'], done: ['منجز', 'Done', 'ok'], rejected: ['مرفوض', 'Rejected', 'bad'] };
  const ITYPES = { safety: ['سلامة', 'Safety'], equip: ['معدات', 'Equipment'], maint: ['صيانة', 'Maintenance'], ops: ['تشغيل', 'Operations'], staff: ['موظفين', 'Staff'], other: ['أخرى', 'Other'] };
  M.rType = (t) => L(...(RTYPES[t] || RTYPES.other).slice(0, 2));
  M.rStat = (s) => `<span class="pill ${(RSTAT[s] || RSTAT.open)[2]}">${L(...(RSTAT[s] || RSTAT.open).slice(0, 2))}</span>`;
  M.RSTAT = RSTAT;
  const tempBad = (r) => (r.fridge != null && r.fridge !== '' && (+r.fridge < 0 || +r.fridge > 5)) || (r.freezer != null && r.freezer !== '' && (+r.freezer > -18 || +r.freezer < -30));

  P.ops = () => {
    const tabs = [['handover', L('تسليم الوردية', 'Shift handover')], ['temp', L('الحرارة', 'Temperature')], ['incident', L('الحوادث والمشاكل', 'Incidents & issues')]];
    const t = M.tab('ops', S.me.role === 'tl' ? 'handover' : 'handover');
    return `<div class="ph"><div><h1>${L('العمليات', 'Operations')}</h1></div></div>${M.tabs('ops', tabs, t)}${({ handover, temp, incident, zones, requests }[t] || handover)()}`;
  };

  function handover() {
    const d = S.tab.hDate || M.today();
    const shf = S.tab.hShift || (S.me.role === 'tl' ? S.me.shift : M.currentShift());
    const h = M.get('handover', `${d}~${shf}`) || { checks: {} };
    const canEdit = M.can('handover');
    const recent = M.list('handover').sort((a, b) => (b.date + b.shift).localeCompare(a.date + a.shift)).slice(0, 8);
    return `<div class="grid g2"><div class="card"><div class="card-h"><h2>${L('تسليم الوردية', 'Shift handover')}</h2></div>
      <div class="row" style="margin-bottom:8px"><label class="f">${L('التاريخ', 'Date')}<input type="date" value="${d}" data-chg="hDate"></label><label class="f">${L('الوردية', 'Shift')}<select data-chg="hShift">${M.SHIFTS.map((s) => `<option value="${s}" ${s === shf ? 'selected' : ''}>${M.shiftName(s)}</option>`).join('')}</select></label></div>
      <form id="hoF">${CHECKS().map((c, i) => { const v = h.checks[i + 1] ?? (canEdit ? 'ok' : undefined); return `<div class="chk"><div><b class="small">${i + 1}. ${c}</b><input name="n${i + 1}" placeholder="${L('ملاحظة', 'Note')}" value="${esc((h.notes || {})[i + 1] || '')}" style="width:100%;margin-top:4px;font-size:12px;padding:5px 8px" ${canEdit ? '' : 'disabled'}></div><div class="seg" data-k="${i + 1}"><button type="button" class="ok" data-v="ok" aria-pressed="${v === 'ok'}">${L('سليم', 'OK')}</button><button type="button" class="bad" data-v="bad" aria-pressed="${v === 'bad'}">${L('فيه ملاحظة', 'Issue')}</button></div></div>`; }).join('')}
      <h3 style="margin-top:12px">${L('الأرقام', 'Numbers')}</h3>
      <div class="row">${[['orders', L('الطلبات', 'Orders')], ['short', 'Short'], ['skip', 'Skip'], ['tickets', L('التذاكر المفتوحة', 'Open tickets')], ['pendingRecv', L('الاستلام المعلّق', 'Pending receiving')]].map(([k, n]) => `<label class="f" style="flex:1 1 90px">${n}<input type="number" min="0" name="${k}" value="${h[k] ?? ''}" ${canEdit ? '' : 'disabled'}></label>`).join('')}</div>
      <label class="f" style="margin-top:8px">${L('ملاحظات للوردية الجاية', 'Notes for the next shift')}<textarea name="note" ${canEdit ? '' : 'disabled'}>${esc(h.note || '')}</textarea></label>
      ${canEdit ? `<div class="row" style="margin-top:10px"><button type="button" class="btn pri" data-act="hoSave" data-id="${d}~${shf}" data-d="${d}" data-s="${shf}">${M.icon('check')} ${L('حفظ التسليم', 'Save handover')}</button>${h.by ? `<span class="muted small">${L('آخر حفظ', 'Last saved by')} ${bdi(h.by)}</span>` : ''}</div>` : ''}</form></div>
      <div class="card"><div class="card-h"><h2>${L('آخر التسليمات', 'Recent handovers')}</h2></div>${recent.length ? `<div class="list">${recent.map((r) => { const bad = Object.values(r.checks || {}).filter((v) => v === 'bad').length; return `<button class="it ${bad ? 'warn' : ''}" style="font:inherit;color:inherit;text-align:start;cursor:pointer" data-act="hoOpen" data-d="${r.date}" data-s="${r.shift}"><span class="pill sh-${r.shift}">${M.shiftName(r.shift)}</span><span class="b"><b>${M.fmt(r.date)}</b><small>${bad ? L(`${bad} نقطة فيها ملاحظة`, `${bad} issues`) : L('كل النقاط سليمة', 'All checks OK')} · ${L('الطلبات', 'Orders')} ${r.orders ?? '—'} · Short ${r.short ?? '—'}</small></span></button>`; }).join('')}</div>` : M.empty(L('ما فيه تسليمات', 'No handovers yet'))}</div></div>`;
  }
  A.hDate = (el) => { S.tab.hDate = el.value; M.render(); };
  A.hShift = (el) => { S.tab.hShift = el.value; M.render(); };
  A.hoOpen = (el) => { S.tab.hDate = el.dataset.d; S.tab.hShift = el.dataset.s; M.render(); scrollTo(0, 0); };
  document.addEventListener('click', (e) => {
    const b = e.target.closest('#hoF .seg button'); if (!b || b.closest('[disabled]')) return;
    b.parentElement.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', x === b));
  });
  A.hoSave = async (el) => {
    const f = document.getElementById('hoF'); const v = M.form(f);
    const checks = {}, notes = {};
    f.querySelectorAll('.seg').forEach((s) => { const b = s.querySelector('[aria-pressed=true]'); checks[s.dataset.k] = b ? b.dataset.v : null; });
    for (let i = 1; i <= 6; i++) notes[i] = v['n' + i] || null;
    const nums = {}; for (const k of ['orders', 'short', 'skip', 'tickets', 'pendingRecv']) nums[k] = v[k] === '' ? null : +v[k];
    if (Object.values(checks).some((x) => !x)) return M.toast(L('اختر سليم أو فيه ملاحظة لكل نقطة', 'Mark every check'), true);
    if (await M.put('handover', el.dataset.id, { date: el.dataset.d, shift: el.dataset.s, checks, notes, ...nums, note: v.note, by: S.me.name }, { log: L('كتب تسليم', 'wrote a handover') + ' · ' + M.shiftName(el.dataset.s) })) M.toast(L('انحفظ التسليم', 'Handover saved'));
    M.render();
  };

  function temp() {
    const canEdit = M.can('temp');
    const d = S.tab.tDate || M.today();
    const list = M.list('temp').filter((r) => r.date >= M.addDays(d, -6) && r.date <= d).sort((a, b) => (b.date + b.shift + b.slot).localeCompare(a.date + a.shift + a.slot));
    const shf = S.me.role === 'tl' ? S.me.shift : M.currentShift();
    const nextSlot = list.filter((r) => r.date === M.today() && r.shift === shf).length ? 2 : 1;
    return `<div class="grid g2">${canEdit ? `<div class="card"><div class="card-h"><h2>${L('تسجيل قراءة', 'Record a reading')}</h2></div><form id="tF">
      <div class="row"><label class="f">${L('التاريخ', 'Date')}<input type="date" name="date" value="${M.today()}"></label><label class="f">${L('الوردية', 'Shift')}<select name="shift">${M.SHIFTS.map((s) => `<option value="${s}" ${s === shf ? 'selected' : ''}>${M.shiftName(s)}</option>`).join('')}</select></label><label class="f">${L('القراءة', 'Reading')}<select name="slot"><option value="1" ${nextSlot === 1 ? 'selected' : ''}>${L('الأولى', 'First')}</option><option value="2" ${nextSlot === 2 ? 'selected' : ''}>${L('الثانية', 'Second')}</option></select></label></div>
      <div class="row"><label class="f">${L('الثلاجة °C (0 إلى 5)', 'Fridge °C (0 to 5)')}<input type="number" step="0.1" name="fridge" inputmode="decimal"></label><label class="f">${L('الفريزر °C (‎-18 أو أبرد)', 'Freezer °C (-18 or colder)')}<input type="number" step="0.1" name="freezer" inputmode="decimal"></label></div>
      <label class="f">${L('رقم التذكرة (إذا القراءة برا النطاق)', 'Ticket no. (if out of range)')}<input name="ticket" class="ltr"></label>
      <div class="row" style="margin-top:10px"><button type="button" class="btn pri" data-act="tSave">${M.icon('temp')} ${L('حفظ القراءة', 'Save reading')}</button></div></form>
      <p class="muted small">${L('القراءة مرتين كل شفت. أي قراءة برا النطاق تنعلّم حمراء وتطلب تذكرة.', 'Read twice every shift. Out-of-range readings turn red and need a ticket.')}</p></div>` : ''}
      <div class="card"><div class="card-h"><h2>${L('آخر 7 أيام', 'Last 7 days')}</h2></div>${list.length ? `<div class="scroll"><table><tr><th>${L('اليوم', 'Day')}</th><th>${L('الوردية', 'Shift')}</th><th>#</th><th>${L('ثلاجة', 'Fridge')}</th><th>${L('فريزر', 'Freezer')}</th><th>${L('تذكرة', 'Ticket')}</th></tr>${list.map((r) => `<tr style="${tempBad(r) ? 'background:var(--bad-t)' : ''}"><td>${M.fmt(r.date)}</td><td>${M.shiftName(r.shift)}</td><td>${r.slot}</td><td class="num ltr" style="${+r.fridge < 0 || +r.fridge > 5 ? 'color:var(--bad);font-weight:700' : ''}">${r.fridge ?? '—'}</td><td class="num ltr" style="${+r.freezer > -18 ? 'color:var(--bad);font-weight:700' : ''}">${r.freezer ?? '—'}</td><td class="ltr">${esc(r.ticket || (tempBad(r) ? '⚠' : ''))}</td></tr>`).join('')}</table></div>` : M.empty(L('ما فيه قراءات', 'No readings'))}</div></div>`;
  }
  A.tSave = async () => {
    const f = M.form(document.getElementById('tF'));
    if (f.fridge === '' && f.freezer === '') return M.toast(L('اكتب قراءة وحدة على الأقل', 'Enter at least one reading'), true);
    const r = { date: f.date, shift: f.shift, slot: +f.slot, fridge: f.fridge === '' ? null : +f.fridge, freezer: f.freezer === '' ? null : +f.freezer, ticket: f.ticket || null, by: S.me.name };
    if (tempBad(r) && !r.ticket) return M.toast(L('القراءة برا النطاق: اكتب رقم التذكرة', 'Out of range: enter a ticket number'), true);
    if (await M.put('temp', `${r.date}~${r.shift}~${r.slot}`, r, { log: L('سجّل حرارة', 'recorded temperature') })) M.toast(tempBad(r) ? L('انحفظت (برا النطاق)', 'Saved (out of range)') : L('انحفظت', 'Saved'), tempBad(r));
    M.render();
  };

  function incident() {
    const canEdit = M.can('incident');
    const f = S.tab.incF || 'open';
    const list = M.list('incident').filter((i) => f === 'all' || i.status === f).sort((a, b) => (b.date || '').localeCompare(a.date || ''));
    return `<div class="card"><div class="card-h"><div class="chips">${[['open', L('مفتوحة', 'Open')], ['solved', L('محلولة', 'Solved')], ['all', L('الكل', 'All')]].map(([k, n]) => `<button class="chip" data-act="tab" data-key="incF" data-v="${k}" aria-pressed="${f === k}">${n}</button>`).join('')}</div>${canEdit ? `<button class="btn pri sm grow" data-act="incEdit">${M.icon('plus')} ${L('تسجيل', 'Log')}</button>` : ''}</div>
      ${list.length ? `<div class="list">${list.map((i) => `<div class="it ${i.status === 'open' && i.sev === 'high' ? 'bad' : ''}"><span class="pill ${i.sev === 'high' ? 'bad' : i.sev === 'med' ? 'warn' : ''}">${i.sev === 'high' ? L('عالية', 'High') : i.sev === 'med' ? L('متوسطة', 'Medium') : L('عادية', 'Normal')}</span><div class="b"><b>${esc(i.title)}</b><small>${L(...(ITYPES[i.type] || ITYPES.other))} · ${L('المسؤول', 'Owner')}: ${bdi(i.owner || '—')} · ${M.fmt(i.date)}</small></div><span class="pill ${i.status === 'open' ? 'warn' : 'ok'}">${i.status === 'open' ? L('مفتوحة', 'Open') : L('محلولة', 'Solved')}</span>${canEdit ? `<button class="btn sm" data-act="incEdit" data-id="${i.id}">${L('تعديل', 'Edit')}</button>` : ''}</div>`).join('')}</div>` : M.empty(L('ما فيه شي', 'Nothing here'))}</div>`;
  }
  A.incEdit = (el) => {
    const i = el.dataset.id ? M.list('incident').find((x) => x.id === el.dataset.id) : { type: 'ops', sev: 'normal', status: 'open', date: M.today() };
    M.dialog({
      title: el.dataset.id ? L('تعديل', 'Edit') : L('حادث أو مشكلة جديدة', 'New incident or issue'),
      body: `<label class="f">${L('الوصف', 'Description')}<input name="title" value="${esc(i.title || '')}"></label>
        <div class="row"><label class="f">${L('النوع', 'Type')}<select name="type">${Object.keys(ITYPES).map((k) => `<option value="${k}" ${k === i.type ? 'selected' : ''}>${L(...ITYPES[k])}</option>`).join('')}</select></label>
        <label class="f">${L('الخطورة', 'Severity')}<select name="sev"><option value="normal">${L('عادية', 'Normal')}</option><option value="med" ${i.sev === 'med' ? 'selected' : ''}>${L('متوسطة', 'Medium')}</option><option value="high" ${i.sev === 'high' ? 'selected' : ''}>${L('عالية', 'High')}</option></select></label></div>
        <div class="row"><label class="f">${L('المسؤول', 'Owner')}<input name="owner" value="${esc(i.owner || '')}" list="rosterNames"></label><label class="f">${L('التاريخ', 'Date')}<input type="date" name="date" value="${i.date}"></label>
        <label class="f">${L('الحالة', 'Status')}<select name="status"><option value="open">${L('مفتوحة', 'Open')}</option><option value="solved" ${i.status === 'solved' ? 'selected' : ''}>${L('محلولة', 'Solved')}</option></select></label></div>
        <datalist id="rosterNames">${M.roster().map((e) => `<option value="${esc(e.name)}">`).join('')}</datalist>`,
      foot: `<button class="btn" data-close>${L('إلغاء', 'Cancel')}</button><button class="btn pri" id="ok">${L('حفظ', 'Save')}</button>`,
      onOpen: (ov, close) => ov.querySelector('#ok').onclick = async () => { const f = M.form(ov); if (!f.title) return M.toast(L('اكتب الوصف', 'Enter a description'), true); await M.put('incident', el.dataset.id || M.uid(), f, { log: L('سجّل مشكلة', 'logged an issue') + ': ' + f.title }); close(); M.render(); },
    });
  };

  function zones() {
    const canEdit = M.can('zone');
    const list = M.list('zone').sort((a, b) => a.name.localeCompare(b.name));
    return `<div class="card"><div class="card-h"><h2>${L('مناطق الستور ومسؤول كل منطقة', 'Store zones and owners')}</h2>${canEdit ? `<button class="btn sm pri grow" data-act="zoneEdit">${M.icon('plus')} ${L('منطقة', 'Zone')}</button>` : ''}</div>
      ${list.length ? `<div class="grid g3">${list.map((z) => `<div class="it"><div class="b"><b class="ltr" style="text-align:start">${esc(z.name)}</b><small>${bdi(z.owner || '—')}</small></div>${canEdit ? `<button class="btn sm" data-act="zoneEdit" data-id="${z.id}">${L('تعديل', 'Edit')}</button>` : ''}</div>`).join('')}</div>` : M.empty(L('ما فيه مناطق', 'No zones'))}</div>`;
  }
  A.zoneEdit = (el) => {
    const z = el.dataset.id ? M.list('zone').find((x) => x.id === el.dataset.id) : {};
    M.dialog({
      title: L('منطقة', 'Zone'),
      body: `<label class="f">${L('اسم المنطقة', 'Zone name')}<input name="name" value="${esc(z.name || '')}"></label><label class="f">${L('المسؤول', 'Owner')}<input name="owner" list="rn2" value="${esc(z.owner || '')}"></label><datalist id="rn2">${M.roster().map((e) => `<option value="${esc(e.name)}">`).join('')}</datalist>`,
      foot: `${el.dataset.id ? `<button class="btn danger" id="del" style="margin-inline-end:auto">${L('حذف', 'Delete')}</button>` : ''}<button class="btn" data-close>${L('إلغاء', 'Cancel')}</button><button class="btn pri" id="ok">${L('حفظ', 'Save')}</button>`,
      onOpen: (ov, close) => {
        ov.querySelector('#ok').onclick = async () => { const f = M.form(ov); if (!f.name) return; await M.put('zone', el.dataset.id || M.uid(), f); close(); M.render(); };
        const d = ov.querySelector('#del'); if (d) d.onclick = async () => { await M.put('zone', el.dataset.id, {}, { deleted: true }); close(); M.render(); };
      },
    });
  };

  // ---------- requests (used by store page and HQ) ----------
  M.requestsHtml = (rows, { allStores } = {}) => {
    const canNew = S.me.role !== 'mgr' || S.store;
    return `<div class="card"><div class="card-h"><h2>${L('الطلبات', 'Requests')}</h2>${canNew && !allStores ? `<button class="btn sm pri grow" data-act="reqNew">${M.icon('plus')} ${L('طلب جديد', 'New request')}</button>` : ''}</div>
      ${rows.length ? `<div class="list">${rows.map((r) => `<div class="it"><span class="pill">${M.rType(r.type)}</span><div class="b"><b>${esc(r.title)}</b><small>${allStores ? esc(M.storeName(r.store)) + ' · ' : ''}${bdi(r.by || '')} · ${M.fmt(r.date)}${r.reply ? ' · ' + L('الرد', 'Reply') + ': ' + esc(r.reply) : ''}</small>${r.details ? `<small style="display:block">${esc(r.details)}</small>` : ''}</div>${M.rStat(r.status)}${S.me.role !== 'tl' ? `<button class="btn sm" data-act="reqReply" data-id="${esc(r.id)}" data-st="${esc(r.store || S.store)}">${L('متابعة', 'Follow up')}</button>` : ''}</div>`).join('')}</div>` : M.empty(L('ما فيه طلبات', 'No requests'))}</div>`;
  };
  function requests() {
    const rows = M.list('request').sort((a, b) => (b.date || '').localeCompare(a.date || ''));
    return M.requestsHtml(rows);
  }
  A.reqNew = () => {
    M.dialog({
      title: L('طلب جديد', 'New request'),
      body: `<div class="row"><label class="f">${L('النوع', 'Type')}<select name="type">${Object.keys(RTYPES).map((k) => `<option value="${k}">${M.rType(k)}</option>`).join('')}</select></label></div><label class="f">${L('العنوان', 'Title')}<input name="title"></label><label class="f">${L('التفاصيل', 'Details')}<textarea name="details"></textarea></label>`,
      foot: `<button class="btn" data-close>${L('إلغاء', 'Cancel')}</button><button class="btn pri" id="ok">${L('إرسال', 'Send')}</button>`,
      onOpen: (ov, close) => ov.querySelector('#ok').onclick = async () => { const f = M.form(ov); if (!f.title) return M.toast(L('اكتب العنوان', 'Enter a title'), true); await M.put('request', M.uid(), { ...f, status: 'open', by: S.me.name, date: M.today() }, { log: L('رفع طلب', 'raised a request') + ': ' + f.title }); close(); M.render(); },
    });
  };
  A.reqReply = (el) => {
    const st = el.dataset.st; const r = M.D.list(st, 'request').find((x) => x.id === el.dataset.id);
    M.dialog({
      title: esc(r.title),
      body: `<label class="f">${L('المرحلة', 'Stage')}<select name="status">${Object.keys(RSTAT).map((k) => `<option value="${k}" ${k === r.status ? 'selected' : ''}>${L(...RSTAT[k].slice(0, 2))}</option>`).join('')}</select></label><label class="f">${L('الرد', 'Reply')}<textarea name="reply">${esc(r.reply || '')}</textarea></label>`,
      foot: `<button class="btn" data-close>${L('إلغاء', 'Cancel')}</button><button class="btn pri" id="ok">${L('حفظ', 'Save')}</button>`,
      onOpen: (ov, close) => ov.querySelector('#ok').onclick = async () => { const f = M.form(ov); await M.put('request', r.id, { status: f.status, reply: f.reply || null, replyBy: S.me.name }, { store: st, log: L('رد على طلب', 'answered a request') + ': ' + r.title }); close(); M.render(); },
    });
  };

  // ================= COMPLIANCE & GOLDEN AUDIT =================
  M.AUDIT = () => [
    [L('القانوني والتراخيص', 'Legal & licenses'), [L('رخصة البلدية معلقة وسارية', 'Municipality license displayed & valid'), L('شهادة الدفاع المدني سارية', 'Civil defense certificate valid'), L('الشهادات الصحية للموظفين سارية', 'Staff health certificates valid'), L('سجل مكافحة الحشرات محدث', 'Pest control log up to date')]],
    [L('السلامة', 'Safety'), ['Fire Safety: ' + L('الطفايات مفحوصة ومكانها واضح', 'extinguishers checked & visible'), 'Fire Safety: ' + L('مخارج الطوارئ مفتوحة', 'emergency exits clear'), 'Physical Hazards: ' + L('ما فيه عوائق أو أرضية مبلولة', 'no obstacles or wet floors'), 'Associate Safety: ' + L('معدات الحماية مستخدمة', 'PPE in use')]],
    [L('النظافة والصيانة', 'Cleanliness & maintenance'), [L('الممرات والأرفف نظيفة', 'Aisles & shelves clean'), L('الثلاجات والفريزرات نظيفة', 'Chillers & freezers clean'), L('دورات المياه نظيفة', 'Restrooms clean'), L('ما فيه أعطال صيانة معلقة', 'No open maintenance faults')]],
    [L('فحص الجودة', 'Quality check'), ['Dispatch Quality: ' + L('الطلبات مطابقة', 'orders accurate'), 'Dispatch Quality: ' + L('التغليف سليم', 'packaging intact'), L('الصلاحية و FEFO مطبقة', 'Expiry & FEFO applied')]],
    [L('تدقيق العمليات (المشرف)', 'Operations audit (supervisor)'), [L('تسليم الورديات مكتوب', 'Handovers written'), L('الحرارة مسجلة مرتين كل شفت', 'Temperature recorded twice per shift'), L('خطة ميزان منفذة', 'Mizan plan followed'), L('التذاكر محدثة في ClickUp', 'Tickets updated in ClickUp')]],
    [L('منطقة التسليم LM و Driver Safety', 'LM handoff & Driver Safety'), [L('منطقة التسليم منظمة', 'Handoff area organized'), 'Driver Safety: ' + L('مسار السائقين آمن', 'driver path safe'), L('ما فيه طلبات متأخرة في منطقة التسليم', 'No late orders in handoff area')]],
  ];
  P.comp = () => {
    const tabs = [['permits', L('التصاريح', 'Permits')], ['pest', L('مكافحة الحشرات', 'Pest control')], ['audit', L('القولدن أوديت', 'Golden audit')]];
    const t = M.tab('comp', 'permits');
    return `<div class="ph"><div><h1>${L('الامتثال والقولدن أوديت', 'Compliance & golden audit')}</h1></div></div>${M.tabs('comp', tabs, t)}${({ permits, pest, audit }[t] || permits)()}`;
  };
  function permits() {
    const p = M.cfg('permits'); const canEdit = M.can('cfg', 'permits');
    const row = (k, n) => { const e = p[k] && p[k].expiry; const d = e ? M.daysBetween(M.today(), e) : null; const cls = d == null ? '' : d < 0 ? 'bad' : d <= 30 ? 'warn' : 'ok'; return `<div class="it ${cls === 'bad' ? 'bad' : cls === 'warn' ? 'warn' : ''}"><div class="b"><b>${n}</b><small>${e ? M.fmt(e, { day: 'numeric', month: 'long', year: 'numeric' }) : L('ما انضاف تاريخ', 'No date set')}</small></div>${d != null ? `<span class="pill ${cls}">${d < 0 ? L('منتهي', 'Expired') : L(`باقي ${d} يوم`, `${d} days left`)}</span>` : ''}${canEdit ? `<input type="date" value="${e || ''}" data-chg="permitSet" data-k="${k}" aria-label="${n}">` : ''}</div>`; };
    return `<div class="card"><div class="card-h"><h2>${L('تصاريح البلدية والدفاع المدني', 'Municipality & civil defense permits')}</h2></div><div class="list">${row('baladiya', L('تصريح البلدية', 'Municipality permit'))}${row('civil', L('تصريح الدفاع المدني', 'Civil defense permit'))}</div><p class="muted small">${L('التنبيه يطلع قبل الانتهاء بشهر.', 'Alerts start one month before expiry.')}</p></div>`;
  }
  A.permitSet = async (el) => { await M.put('cfg', 'permits', { [el.dataset.k]: { expiry: el.value || null } }, { log: L('حدّث تصريح', 'updated a permit') }); M.render(); };
  function pest() {
    const months = M.cfg('pest').months || {}; const canEdit = M.can('cfg', 'pest');
    const cur = M.today().slice(0, 7);
    const list = [...Array(12)].map((_, i) => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - 11 + i); return M.iso(d).slice(0, 7); });
    return `<div class="card"><div class="card-h"><h2>${L('زيارات مكافحة الحشرات', 'Pest control visits')}</h2></div>
      <div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(110px,1fr))">${list.map((m) => { const v = months[m]; const missed = !v && m < cur; return `<button class="it ${missed ? 'bad' : ''}" style="flex-direction:column;align-items:flex-start;gap:2px;font:inherit;color:inherit;cursor:${canEdit ? 'pointer' : 'default'};${v ? 'background:var(--ok-t);border-color:var(--ok)' : ''}" ${canEdit ? `data-act="pestSet" data-m="${m}"` : ''}><b>${M.fmt(m + '-01', { month: 'long' })}</b><small class="muted">${m.slice(0, 4)}</small><span class="pill ${v ? 'ok' : missed ? 'bad' : ''}">${v ? '✓ ' + M.fmt(v, { day: 'numeric', month: 'short' }) : missed ? L('فات بدون زيارة', 'Missed') : m === cur ? L('هالشهر', 'This month') : '—'}</span></button>`; }).join('')}</div></div>`;
  }
  A.pestSet = (el) => {
    const m = el.dataset.m; const v = (M.cfg('pest').months || {})[m];
    M.dialog({ title: M.fmt(m + '-01', { month: 'long', year: 'numeric' }), body: `<label class="f">${L('تاريخ الزيارة', 'Visit date')}<input type="date" name="d" value="${v || m + '-01'}"></label>`,
      foot: `${v ? `<button class="btn danger" id="del" style="margin-inline-end:auto">${L('حذف', 'Remove')}</button>` : ''}<button class="btn" data-close>${L('إلغاء', 'Cancel')}</button><button class="btn pri" id="ok">${L('حفظ', 'Save')}</button>`,
      onOpen: (ov, close) => { ov.querySelector('#ok').onclick = async () => { await M.put('cfg', 'pest', { months: { [m]: M.form(ov).d } }); close(); M.render(); }; const d = ov.querySelector('#del'); if (d) d.onclick = async () => { await M.put('cfg', 'pest', { months: { [m]: null } }); close(); M.render(); }; } });
  };
  function audit() {
    const canEdit = M.can('audit');
    const hist = M.list('audit').sort((a, b) => b.date.localeCompare(a.date));
    return `<div class="grid g2"><div class="card"><div class="card-h"><h2>${L('فحص يدوي للستور بنتيجة من 100', 'Manual store check scored out of 100')}</h2>${canEdit ? `<button class="btn pri sm grow" data-act="auditNew">${M.icon('plus')} ${L('أوديت جديد', 'New audit')}</button>` : ''}</div>
      <p class="muted small" style="margin:0">${L('ست أقسام. كل بند مطابق أو غير مطابق مع ملاحظة، والنتيجة تنحفظ بتاريخها وتطلع للمدير.', 'Six sections. Each item is compliant or not with a note; the score is saved with its date and shown to the manager.')}</p>
      <div class="list" style="margin-top:12px">${M.AUDIT().map(([s, items], i) => `<div class="it"><span class="pill">${i + 1}</span><div class="b"><b>${s}</b><small>${items.length} ${L('بنود', 'items')}</small></div></div>`).join('')}</div></div>
      <div class="card"><div class="card-h"><h2>${L('النتائج', 'Results')}</h2></div>${hist.length ? `<div class="list">${hist.map((h) => `<button class="it" style="font:inherit;color:inherit;text-align:start;cursor:pointer" data-act="auditNew" data-id="${h.id}"><span class="score" style="font-size:22px;color:${h.score >= 85 ? 'var(--ok)' : h.score >= 70 ? 'var(--warn)' : 'var(--bad)'}">${h.score}</span><span class="b"><b>${M.fmt(h.date, { day: 'numeric', month: 'long', year: 'numeric' })}</b><small>${h.by ? bdi(h.by) : ''}</small></span></button>`).join('')}</div>` : M.empty(L('ما فيه أوديت بعد', 'No audits yet'))}</div></div>`;
  }
  A.auditNew = (el) => {
    const h = el.dataset.id ? M.list('audit').find((x) => x.id === el.dataset.id) : { date: M.today(), items: {} };
    const ro = !M.can('audit');
    const secs = M.AUDIT();
    M.dialog({
      wide: true, title: L('القولدن أوديت', 'Golden audit') + ' · ' + M.fmt(h.date),
      body: `${!el.dataset.id ? `<label class="f" style="max-width:200px">${L('التاريخ', 'Date')}<input type="date" name="date" value="${h.date}"></label>` : ''}<div id="auF">${secs.map(([s, items], si) => `<h3 style="margin:10px 0 4px">${si + 1}. ${s}</h3>${items.map((it, ii) => { const k = `${si}.${ii}`; const v = (h.items || {})[k] || {}; return `<div class="chk" data-k="${k}"><div><span class="small">${esc(it)}</span><input data-n placeholder="${L('ملاحظة', 'Note')}" value="${esc(v.note || '')}" style="width:100%;margin-top:3px;font-size:12px;padding:4px 8px" ${ro ? 'disabled' : ''}></div><div class="seg"><button type="button" class="ok" data-v="1" aria-pressed="${v.ok === true}" ${ro ? 'disabled' : ''}>${L('مطابق', 'Pass')}</button><button type="button" class="bad" data-v="0" aria-pressed="${v.ok === false}" ${ro ? 'disabled' : ''}>${L('غير مطابق', 'Fail')}</button></div></div>`; }).join('')}`).join('')}</div>`,
      foot: `<span class="muted small" style="margin-inline-end:auto" id="auS"></span><button class="btn" data-close>${L('إغلاق', 'Close')}</button>${ro ? '' : `<button class="btn pri" id="ok">${L('حفظ النتيجة', 'Save score')}</button>`}`,
      onOpen: (ov, close) => {
        const calc = () => { const all = [...ov.querySelectorAll('.chk')]; const ans = all.filter((c) => c.querySelector('[aria-pressed=true]')); const pass = ans.filter((c) => c.querySelector('[aria-pressed=true]').dataset.v === '1'); const sc = ans.length ? Math.round((pass.length / ans.length) * 100) : 0; ov.querySelector('#auS').textContent = `${L('النتيجة', 'Score')}: ${sc} · ${ans.length}/${all.length}`; return { sc, ans, all }; };
        ov.addEventListener('click', (e) => { const b = e.target.closest('.seg button'); if (!b || b.disabled) return; b.parentElement.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', x === b)); calc(); });
        calc();
        const ok = ov.querySelector('#ok'); if (ok) ok.onclick = async () => {
          const { sc, ans, all } = calc(); if (ans.length < all.length) return M.toast(L('علّم كل البنود', 'Mark every item'), true);
          const items = {}; all.forEach((c) => { const b = c.querySelector('[aria-pressed=true]'); items[c.dataset.k] = { ok: b.dataset.v === '1', note: c.querySelector('[data-n]').value || null }; });
          const date = el.dataset.id ? h.date : (ov.querySelector('[name=date]').value || M.today());
          await M.put('audit', el.dataset.id || date, { date, items, score: sc, by: S.me.name }, { log: L('سجّل قولدن أوديت', 'saved a golden audit') + ` (${sc})` }); close(); M.render();
        };
      },
    });
  };

  // ================= MIZAN =================
  M.RATE = () => [L('المخزون', 'Inventory'), 'Short / Skip', 'Late SLAM', L('الإنتاجية', 'Productivity'), L('التذاكر', 'Tickets'), L('الحرارة', 'Temperature'), L('التسليم', 'Handover'), L('مهمة الشفت', 'Shift task'), L('الاستلام والكتالوج', 'Receiving & catalog'), L('الانضباط', 'Discipline')];
  const TEMPLATE = () => [
    L('قائمة التذاكر وحالتها، وكل المهام والتذاكر في ClickUp بمسؤول وموعد', 'Ticket list & status; all tasks and tickets in ClickUp with owner and due date'),
    L('تسليم Bridges و Root Causes كلها (DDD و Amazon Now محدّث)', 'Deliver all Bridges & Root Causes (DDD & Amazon Now updated)'),
    L('رفع مشاكل الكتالوج عبر الرابط', 'Raise catalog issues through the link'),
    L('تسجيل الحرارة مرتين كل شفت', 'Record temperature twice every shift'),
    L('دعم W2W: موظف يدعم Aisle Captain يوميًا', 'W2W support: one associate supports the Aisle Captain daily'),
    'Simple Count', 'Cycle Count', 'Bin Expiry Check & Bin Count Check',
    L('Quality checks بالتنسيق مع المسائي', 'Quality checks with the evening shift'),
    L('YSM مكتمل وينرسل في وقته', 'YSM complete and sent on time'),
  ];
  const LATE = ['High Order Volume During Peak Time', 'All Pickers Engaged with Active Orders', 'HRX-Vendor Inbound Operational Pressure'];
  M.mizanDue = (week) => {
    // on-time completion % for tasks due up to today
    let due = 0, onTime = 0; const today = M.today();
    for (const t of M.mizanTasks(S.store, week)) { if (t.due && t.due <= today) { due++; if (t.done && (!t.doneAt || t.doneAt <= t.due)) onTime++; } }
    return { due, onTime, rate: due ? Math.round((onTime / due) * 100) : null };
  };
  P.mizan = () => {
    const isTl = S.me.role === 'tl';
    const wk = S.tab.mWeek || M.weekStart();
    const shf = isTl ? S.me.shift : S.tab.mShift || 'Early';
    const id = `${wk}~${shf}`;
    const w = M.get('mzw', id) || { tasks: {} };
    const r = M.get('mzt', id) || {};
    const t = M.tab('mz', isTl ? 'tasks' : 'plan');
    const tabs = isTl ? [['tasks', L('مهامي', 'My tasks')], ['report', L('تقرير الخميس', 'Thursday report')], ['rating', L('تقييمي', 'My rating')]]
      : [['plan', L('خطة الأسبوع', 'Week plan')], ['report', L('تقارير القادة', 'Leader reports')], ['rating', L('تقييم السبت', 'Saturday rating')]];
    const head = `<div class="ph"><div><h1>${isTl ? L('مهامي', 'My tasks') : L('ميزان', 'Mizan')}</h1><p class="sub">${L('الأحد توزيع · كل يوم متابعة · الخميس تقرير · السبت تقييم', 'Sun plan · daily follow-up · Thu report · Sat rating')}</p></div>
      <div class="row">${isTl ? `<span class="pill sh-${shf}">${M.shiftName(shf)}</span>` : M.SHIFTS.map((s) => `<button class="chip" data-act="tab" data-key="mShift" data-v="${s}" aria-pressed="${s === shf}">${M.shiftName(s)}</button>`).join('')}
      <button class="btn sm" data-act="mWeek" data-w="${M.addDays(wk, -7)}">‹</button><span class="small">${L('أسبوع', 'Week of')} ${M.fmt(wk, { day: 'numeric', month: 'short' })}</span><button class="btn sm" data-act="mWeek" data-w="${M.addDays(wk, 7)}">›</button></div></div>${M.tabs('mz', tabs, t)}`;
    if (t === 'req') return head + M.requestsHtml(M.list('request').sort((a, b) => (b.date || '').localeCompare(a.date || '')));
    if (t === 'report') return head + reportTab(wk, shf, w, isTl);
    if (t === 'rating') return head + ratingTab(wk, shf, r, isTl);
    return head + tasksTab(wk, shf, w, isTl);
  };
  A.mWeek = (el) => { S.tab.mWeek = el.dataset.w; M.render(); };
  function tasksTab(wk, shf, w, isTl) {
    const today = M.today();
    const tasks = Object.entries(w.tasks || {}).map(([id, t]) => ({ id, ...t })).sort((a, b) => (a.due || '').localeCompare(b.due || ''));
    const done = tasks.filter((t) => t.done).length;
    if (isTl && !w.sent) return M.empty(L('الخطة ما انرسلت لهالأسبوع بعد. تطلع هنا أول ما يرسلها المشرف.', 'This week’s plan has not been sent yet. It appears here once your supervisor sends it.'));
    const list = tasks.map((t) => { const late = w.sent && !t.done && t.due && t.due < today; return `<div class="it ${t.done ? 'done' : late ? 'bad' : ''}"><div class="b"><b>${esc(t.title)}</b><small>${t.due ? M.fmt(t.due) : ''}${late ? ' · <span style="color:var(--bad);font-weight:700">' + L('متأخرة', 'Late') + '</span>' : ''}${t.done && t.evidence ? ' · ' + L('الدليل', 'Evidence') + ': ' + (t.evidence.type === 'photo' ? '📷' : esc(t.evidence.val)) : ''}${t.fromRating ? ' · ' + L('من تقييم الأسبوع الماضي', 'from last rating') : ''}</small></div>
      ${t.done ? `<span class="pill ok">✓ ${L('منجزة', 'Done')}</span>${t.evidence && t.evidence.type === 'photo' ? `<button class="btn sm" data-act="mPhoto" data-id="${t.id}">📷</button>` : ''}` : ''}
      ${isTl && !t.done ? `<button class="btn sm pri" data-act="mDone" data-id="${t.id}" data-w="${wk}~${shf}">${M.icon('check')} ${L('قفل بدليل', 'Close with evidence')}</button>` : ''}
      ${!isTl ? `<button class="btn sm ghost" data-act="mDel" data-id="${t.id}" data-w="${wk}~${shf}" aria-label="${L('حذف', 'Delete')}">${M.icon('x')}</button>` : ''}</div>`; }).join('');
    const sup = !isTl ? `<div class="card"><div class="card-h"><h2>${L('إضافة مهمة', 'Add a task')}</h2></div><form id="mF" class="row"><label class="f" style="flex:3 1 220px">${L('المهمة', 'Task')}<input name="title" list="mTpl"></label><datalist id="mTpl">${TEMPLATE().map((x) => `<option value="${esc(x)}">`).join('')}</datalist>
      <label class="f">${L('الموعد', 'Due')}<select name="due">${[0, 1, 2, 3, 4, 5, 6].map((i) => `<option value="${M.addDays(wk, i)}" ${i === 4 ? 'selected' : ''}>${M.dayName(i)} ${M.fmt(M.addDays(wk, i), { day: 'numeric' })}</option>`).join('')}</select></label>
      <label class="f">${L('لمين', 'For')}<select name="for"><option value="${shf}">${M.shiftName(shf)}</option><option value="all">${L('كل الورديات', 'All shifts')}</option></select></label><button type="button" class="btn pri" data-act="mAdd" data-wk="${wk}">${M.icon('plus')}</button></form>
      <h3 style="margin-top:14px">${L('مهام جاهزة من القالب', 'Ready-made tasks')}</h3><div class="chips">${TEMPLATE().filter((x) => !tasks.some((t) => t.title === x)).map((x) => `<button class="chip" data-act="mTpl" data-wk="${wk}" data-s="${shf}" data-t="${esc(x)}">+ ${esc(x.length > 46 ? x.slice(0, 44) + '…' : x)}</button>`).join('')}</div></div>` : '';
    return `<div class="grid ${isTl ? '' : 'g2'}"><div class="card"><div class="card-h"><h2>${M.shiftName(shf)}</h2><span class="pill ${w.sent ? 'ok' : 'warn'}">${w.sent ? L('الخطة مرسلة', 'Plan sent') : L('مسودة', 'Draft')}</span><span class="grow small muted">${done}/${tasks.length} ${L('منجزة', 'done')}</span></div>
      <div class="meter" style="margin-bottom:12px"><i style="width:${tasks.length ? (done / tasks.length) * 100 : 0}%"></i></div>
      ${tasks.length ? `<div class="list">${list}</div>` : M.empty(L('ما فيه مهام لهالأسبوع', 'No tasks this week'))}
      ${!isTl && tasks.length ? `<div class="row" style="margin-top:12px">${w.sent ? `<span class="muted small">${L('انرسلت', 'Sent')} ${M.ago(w.sentAt)}</span>` : `<button class="btn pri" data-act="mSend" data-wk="${wk}" data-s="${shf}">${M.icon('send')} ${L('إرسال الخطة', 'Send plan')}</button><button class="btn" data-act="mSendAll" data-wk="${wk}">${L('إرسال لكل الورديات', 'Send to all shifts')}</button>`}</div><p class="muted small">${L('التأخير ما ينحسب قبل ما تنرسل الخطة.', 'Lateness is not counted before the plan is sent.')}</p>` : ''}</div>${sup}</div>`;
  }
  A.mAdd = async (el) => {
    const f = M.form(document.getElementById('mF')); if (!f.title) return M.toast(L('اكتب المهمة', 'Enter a task'), true);
    const shifts = f.for === 'all' ? M.SHIFTS : [f.for];
    for (const s of shifts) await M.put('mzw', `${el.dataset.wk}~${s}`, { tasks: { [M.uid()]: { title: f.title, due: f.due, done: false } } }, { log: L('أضاف مهمة', 'added a task') + ': ' + f.title });
    M.render();
  };
  A.mTpl = async (el) => { await M.put('mzw', `${el.dataset.wk}~${el.dataset.s}`, { tasks: { [M.uid()]: { title: el.dataset.t, due: M.addDays(el.dataset.wk, 4), done: false } } }); M.render(); };
  A.mDel = async (el) => { await M.put('mzw', el.dataset.w, { tasks: { [el.dataset.id]: null } }); M.render(); };
  A.mSend = async (el) => { await M.put('mzw', `${el.dataset.wk}~${el.dataset.s}`, { sent: true, sentAt: new Date().toISOString() }, { log: L('أرسل خطة ميزان', 'sent the Mizan plan') + ' · ' + M.shiftName(el.dataset.s) }); M.toast(L('انرسلت الخطة', 'Plan sent')); M.render(); };
  A.mSendAll = async (el) => { for (const s of M.SHIFTS) { const w = M.get('mzw', `${el.dataset.wk}~${s}`); if (w && Object.keys(w.tasks || {}).length) await M.put('mzw', `${el.dataset.wk}~${s}`, { sent: true, sentAt: new Date().toISOString() }); } M.toast(L('انرسلت الخطط', 'Plans sent')); M.render(); };
  A.mPhoto = (el) => {
    const shf = S.me.role === 'tl' ? S.me.shift : S.tab.mShift || 'Early';
    const w = M.get('mzw', `${S.tab.mWeek || M.weekStart()}~${shf}`); const t = w.tasks[el.dataset.id];
    M.dialog({ title: esc(t.title), body: `<img src="${t.evidence.val}" alt="" style="max-width:100%;border-radius:12px">` });
  };
  const shrink = (file) => new Promise((res, rej) => { const img = new Image(); img.onload = () => { const s = Math.min(1, 900 / Math.max(img.width, img.height)); const c = document.createElement('canvas'); c.width = img.width * s; c.height = img.height * s; c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); res(c.toDataURL('image/jpeg', 0.6)); URL.revokeObjectURL(img.src); }; img.onerror = rej; img.src = URL.createObjectURL(file); });
  A.mDone = (el) => {
    M.dialog({
      title: L('قفل المهمة بدليل', 'Close with evidence'),
      body: `<div class="seg" id="evT"><button type="button" data-v="ticket" aria-pressed="true">${L('رقم تذكرة', 'Ticket no.')}</button><button type="button" data-v="photo" aria-pressed="false">${L('صورة', 'Photo')}</button><button type="button" data-v="note" aria-pressed="false">${L('ملاحظة', 'Note')}</button></div>
        <input name="val" id="evV" placeholder="${L('اكتب رقم التذكرة', 'Ticket number')}"><input type="file" accept="image/*" capture="environment" id="evP" hidden>`,
      foot: `<button class="btn" data-close>${L('إلغاء', 'Cancel')}</button><button class="btn pri" id="ok">${M.icon('check')} ${L('تم', 'Done')}</button>`,
      onOpen: (ov, close) => {
        let type = 'ticket';
        ov.querySelector('#evT').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; type = b.dataset.v; ov.querySelectorAll('#evT button').forEach((x) => x.setAttribute('aria-pressed', x === b)); ov.querySelector('#evV').hidden = type === 'photo'; ov.querySelector('#evP').hidden = type !== 'photo'; ov.querySelector('#evV').placeholder = type === 'note' ? L('اكتب الملاحظة', 'Write a note') : L('اكتب رقم التذكرة', 'Ticket number'); };
        ov.querySelector('#ok').onclick = async () => {
          let val;
          if (type === 'photo') { const f = ov.querySelector('#evP').files[0]; if (!f) return M.toast(L('اختر صورة', 'Choose a photo'), true); val = await shrink(f); }
          else { val = ov.querySelector('#evV').value.trim(); if (!val) return M.toast(L('الدليل مطلوب', 'Evidence is required'), true); }
          await M.put('mzw', el.dataset.w, { tasks: { [el.dataset.id]: { done: true, doneAt: M.today(), evidence: { type, val } } } }, { log: L('قفل مهمة', 'closed a task') });
          close(); M.render();
        };
      },
    });
  };
  function reportTab(wk, shf, w, isTl) {
    const rp = w.report || {};
    const ro = !isTl || !!rp.sentAt;
    const fld = (k, n) => `<label class="f" style="flex:1 1 90px">${n}<input type="number" step="any" name="${k}" value="${rp[k] ?? ''}" ${ro ? 'disabled' : ''}></label>`;
    const late = M.mizanTasks(S.store, wk).filter((t) => t.shift === shf && !t.done && t.due < M.today()).length;
    const allSh = !isTl ? `<div class="card"><div class="card-h"><h2>${L('حالة التقارير', 'Report status')}</h2></div><div class="list">${M.SHIFTS.map((s) => { const x = (M.get('mzw', `${wk}~${s}`) || {}).report || {}; return `<div class="it"><span class="pill sh-${s}">${M.shiftName(s)}</span><div class="b"><b>${x.sentAt ? L('انرسل', 'Sent') + ' ' + M.ago(x.sentAt) : L('ما انرسل', 'Not sent')}</b><small>HC ${x.HC ?? '—'} · UPH ${x.UPH ?? '—'} · Short ${x.Short ?? '—'} · Skip ${x.Skip ?? '—'}</small></div></div>`; }).join('')}</div></div>` : '';
    return `<div class="grid ${isTl ? '' : 'g2'}"><div class="card"><div class="card-h"><h2>${L('أرقام الأسبوع', 'Week numbers')} · ${M.shiftName(shf)}</h2>${rp.sentAt ? `<span class="pill ok grow">${L('انرسل', 'Sent')} ${M.ago(rp.sentAt)}</span>` : ''}</div>
      <form id="rpF"><div class="row">${fld('HC', 'HC')}${fld('UPH', 'UPH')}${fld('Short', 'Short')}${fld('Skip', 'Skip')}</div>
      <label class="f" style="margin-top:8px">Late SLAM<select name="lateReason" ${ro ? 'disabled' : ''}><option value="">${L('ما فيه', 'None')}</option>${LATE.map((x) => `<option ${rp.lateReason === x ? 'selected' : ''}>${x}</option>`).join('')}</select></label>
      <label class="f" style="margin-top:8px">${L('وش أنجزت هالأسبوع', 'What you achieved this week')}<textarea name="achieved" ${ro ? 'disabled' : ''}>${esc(rp.achieved || '')}</textarea></label>
      <label class="f" style="margin-top:8px">${L('الدعم اللي تحتاجه', 'Support you need')}<textarea name="support" ${ro ? 'disabled' : ''}>${esc(rp.support || '')}</textarea></label></form>
      ${late ? `<p class="small" style="color:var(--bad)">${L(`عندك ${late} مهمة متأخرة`, `You have ${late} late tasks`)}</p>` : ''}
      ${isTl && !rp.sentAt ? `<button class="btn pri" data-act="rpSend" data-id="${wk}~${shf}">${M.icon('send')} ${L('إرسال التقرير', 'Send report')}</button>` : ''}</div>${allSh}</div>`;
  }
  A.rpSend = async (el) => {
    const f = M.form(document.getElementById('rpF'));
    const rep = { ...f, sentAt: new Date().toISOString() }; for (const k of ['HC', 'UPH', 'Short', 'Skip']) rep[k] = f[k] === '' ? null : +f[k];
    await M.put('mzw', el.dataset.id, { report: rep }, { log: L('أرسل تقرير الخميس', 'sent the Thursday report') }); M.toast(L('انرسل التقرير', 'Report sent')); M.render();
  };
  function ratingTab(wk, shf, r, isTl) {
    const ro = isTl;
    const sc = r.scores || {};
    const total = Object.values(sc).length ? Math.round((Object.values(sc).reduce((a, b) => a + +b, 0) / (Object.values(sc).length * 5)) * 100) : null;
    if (isTl && !r.savedAt) return M.empty(L('التقييم يطلع هنا بعد ما يحفظه المشرف يوم السبت.', 'Your rating appears here after your supervisor saves it on Saturday.'));
    return `<div class="card"><div class="card-h"><h2>${L('تقييم قائد', 'Leader rating')} · ${M.shiftName(shf)}</h2>${total != null ? `<span class="grow score" style="font-size:24px">${total}<small class="muted" style="font-size:12px">/100</small></span>` : ''}</div>
      <form id="raF"><div class="list">${M.RATE().map((n, i) => `<div class="chk"><span>${i + 1}. ${n}</span><div class="seg" data-k="${i + 1}">${[1, 2, 3, 4, 5].map((v) => `<button type="button" data-v="${v}" aria-pressed="${+sc[i + 1] === v}" ${ro ? 'disabled' : ''}>${v}</button>`).join('')}</div></div>`).join('')}</div>
      <label class="f" style="margin-top:10px">${L('ملاحظات', 'Notes')}<textarea name="notes" ${ro ? 'disabled' : ''}>${esc(r.notes || '')}</textarea></label>
      <label class="f" style="margin-top:8px">${L('الخطوات المتفق عليها (كل سطر خطوة، تنضاف تلقائيًا لخطة الأسبوع الجاي)', 'Agreed steps (one per line, added to next week’s plan automatically)')}<textarea name="steps" ${ro ? 'disabled' : ''}>${esc((r.steps || []).join('\n'))}</textarea></label></form>
      ${!ro ? `<button class="btn pri" style="margin-top:10px" data-act="raSave" data-wk="${wk}" data-s="${shf}">${L('حفظ التقييم', 'Save rating')}</button>` : ''}</div>`;
  }
  document.addEventListener('click', (e) => { const b = e.target.closest('#raF .seg button'); if (!b || b.disabled) return; b.parentElement.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', x === b)); });
  A.raSave = async (el) => {
    const fm = document.getElementById('raF'); const f = M.form(fm); const scores = {};
    fm.querySelectorAll('.seg').forEach((s) => { const b = s.querySelector('[aria-pressed=true]'); if (b) scores[s.dataset.k] = +b.dataset.v; });
    if (Object.keys(scores).length < 10) return M.toast(L('قيّم البنود العشرة', 'Rate all ten items'), true);
    const steps = f.steps.split('\n').map((x) => x.trim()).filter(Boolean);
    const id = `${el.dataset.wk}~${el.dataset.s}`;
    const prev = M.get('mzt', id) || {};
    await M.put('mzt', id, { scores, notes: f.notes, steps, savedAt: new Date().toISOString(), by: S.me.name }, { log: L('قيّم قائد', 'rated a leader') + ' · ' + M.shiftName(el.dataset.s) });
    const next = M.addDays(el.dataset.wk, 7); const added = {};
    steps.filter((s) => !(prev.steps || []).includes(s)).forEach((s) => (added[M.uid()] = { title: s, due: M.addDays(next, 4), done: false, fromRating: true }));
    if (Object.keys(added).length) await M.put('mzw', `${next}~${el.dataset.s}`, { tasks: added });
    M.toast(L('انحفظ التقييم وانضافت الخطوات للأسبوع الجاي', 'Rating saved; steps added to next week')); M.render();
  };
})();
