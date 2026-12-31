/* مرر · بصمتي, ممر, accounts, manager dashboard, guide */
(function () {
  'use strict';
  const M = window.Merar, S = M.S, D = M.D, L = M.L, esc = M.esc, bdi = M.bdi, A = M.act, P = M.pages;
  const mins = (h) => { if (!h) return null; const [a, b] = String(h).split(':').map(Number); return a * 60 + (b || 0); };

  // ================= بصمتي والأوفر تايم =================
  M.punchStats = (rows, shiftCfg) => {
    const out = [];
    for (const [date, r] of Object.entries(rows || {}).sort((a, b) => b[0].localeCompare(a[0]))) {
      if (r.code !== 'P' || !r.in) { out.push({ date, ...r, ot: r.ot ? Math.round(r.ot * 60) : 0 }); continue; }
      const from = mins(shiftCfg.from), to = mins(shiftCfg.to), i = mins(r.in), o = mins(r.out);
      let late = i - from; if (late < -720) late += 1440; if (late > 720) late -= 1440;
      let worked = o != null ? o - i : null; if (worked != null && worked < 0) worked += 1440;
      let len = to - from; if (len <= 0) len += 1440;
      let early = o != null ? to - o : 0; if (early < -720) early += 1440; if (early > 720) early -= 1440;
      out.push({ date, ...r, late: Math.max(0, late), early: Math.max(0, early), worked, ot: Math.max(worked != null ? Math.max(0, worked - len) : 0, r.ot ? Math.round(r.ot * 60) : 0) });
    }
    return out;
  };
  P.punch = () => {
    const me = S.me; const sheet = M.get('att', 'sheet') || {};
    const rows = (sheet.rows || {})[me.emp_id];
    const shiftCfg = M.shiftsCfg()[me.shift || 'Early'];
    const cap = M.shiftsCfg().otCap;
    const month = M.today().slice(0, 7);
    const st = rows ? M.punchStats(rows, shiftCfg) : [];
    const mo = st.filter((x) => x.date.startsWith(month));
    const otH = Math.round((mo.reduce((a, x) => a + (x.ot || 0), 0) / 60) * 10) / 10;
    const lateN = mo.filter((x) => x.late > 5).length, earlyN = mo.filter((x) => x.early > 5).length;
    const team = me.role !== 'tl' ? teamOt(sheet, cap, month) : '';
    return `<div class="ph"><div><h1>${L('بصمتي والأوفر تايم', 'My punches & overtime')}</h1><p class="sub">${L('من ملف الحضور', 'From the attendance file')}${sheet.uploaded_at ? ' · ' + M.ago(sheet.uploaded_at) : ''}</p></div></div>
      <div class="grid g4"><div class="kpi"><b>${mo.filter((x) => x.code === 'P').length}</b><small>${L('أيام حضور هالشهر', 'Days present this month')}</small></div><div class="kpi ${lateN ? 'warn' : ''}"><b>${lateN}</b><small>${L('تأخير', 'Late arrivals')}</small></div><div class="kpi ${earlyN ? 'warn' : ''}"><b>${earlyN}</b><small>${L('خروج مبكر', 'Early leaves')}</small></div><div class="kpi ${otH > cap ? 'bad' : ''}"><b>${otH}<small> / ${cap}</small></b><small>${L('ساعات أوفر تايم من السقف', 'Overtime hours of cap')}</small></div></div>
      <div class="card"><div class="card-h"><h2>${L('بصماتي', 'My punches')}</h2><span class="grow muted small">${M.shiftName(me.shift)} ${shiftCfg.from}–${shiftCfg.to}</span></div>
      ${st.length ? `<div class="scroll"><table><tr><th>${L('اليوم', 'Day')}</th><th>${L('الحالة', 'Status')}</th><th>${L('دخول', 'In')}</th><th>${L('خروج', 'Out')}</th><th>${L('تأخير', 'Late')}</th><th>${L('خروج مبكر', 'Early')}</th><th>${L('أوفر تايم', 'OT')}</th></tr>${st.slice(0, 31).map((x) => `<tr><td>${M.fmt(x.date)}</td><td><span class="code ${x.code}" style="cursor:default">${x.code}</span></td><td class="ltr num">${x.in || '—'}</td><td class="ltr num">${x.out || '—'}</td><td class="num" style="${x.late > 5 ? 'color:var(--warn);font-weight:700' : ''}">${x.late ? x.late + L(' د', 'm') : '—'}</td><td class="num" style="${x.early > 5 ? 'color:var(--warn);font-weight:700' : ''}">${x.early ? x.early + L(' د', 'm') : '—'}</td><td class="num">${x.ot ? Math.round(x.ot / 6) / 10 + L(' س', 'h') : '—'}</td></tr>`).join('')}</table></div>` : M.empty(L('ما لقيت بصماتك في ملف الحضور. لازم رقم موظفك في الملف يطابق رقم دخولك.', 'No punches found for you. Your employee number in the file must match your sign-in number.'))}</div>${team}`;
  };
  function teamOt(sheet, cap, month) {
    const c = M.shiftsCfg();
    const list = M.roster().map((e) => { const st = M.punchStats((sheet.rows || {})[e.id], c[e.shift]); const mo = st.filter((x) => x.date.startsWith(month)); return { e, ot: Math.round((mo.reduce((a, x) => a + (x.ot || 0), 0) / 60) * 10) / 10, late: mo.filter((x) => x.late > 5).length }; }).filter((x) => x.ot || x.late).sort((a, b) => b.ot - a.ot).slice(0, 15);
    if (!list.length) return '';
    const max = Math.max(cap, ...list.map((x) => x.ot));
    return `<div class="card"><div class="card-h"><h2>${L('أوفر تايم الفريق هالشهر', 'Team overtime this month')}</h2><span class="grow muted small">${L('السقف', 'Cap')} ${cap} ${L('ساعة', 'h')}</span></div><div class="list" style="gap:8px">${list.map((x) => `<div style="display:grid;grid-template-columns:190px minmax(0,1fr) 70px;gap:10px;align-items:center"><span class="small" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${bdi(x.e.name)}${x.e.role === 'tl' ? ' <span class="pill" style="background:var(--gold);color:#3a2700;font-weight:700">TL</span>' : x.e.role === 'sl' ? ' <span class="pill" style="background:#e3ddf7;color:#3b2a86;font-weight:700">SL</span>' : ''}</span><div class="meter" style="position:relative" data-tip="${x.ot} / ${cap}"><i style="width:${(x.ot / max) * 100}%;background:${x.ot > cap ? 'var(--bad)' : x.ot > cap * 0.8 ? 'var(--warn)' : 'var(--series)'}"></i></div><b class="num small">${x.ot}${L(' س', 'h')}</b></div>`).join('')}</div></div>`;
  }

  // ================= ممر (assistant) =================
  const chat = (M.chat = []);
  const ask = (q) => {
    const s = q.replace(/[؟?]/g, '').trim(); const st = S.store;
    if (!st) return L('افتح ستور من لوحة المدير أول، وبعدين اسألني عنه.', 'Open a store from HQ first, then ask me about it.');
    const today = M.today();
    let date = today; if (/بكر|tomorrow/i.test(s)) date = M.addDays(today, 1); if (/أمس|امس|yesterday/i.test(s)) date = M.addDays(today, -1);
    const dname = date === today ? L('اليوم', 'today') : M.fmt(date);
    let shift = null; if (/صباح|morning|early/i.test(s)) shift = 'Early'; if (/مساء|مسائي|evening|late shift/i.test(s)) shift = 'Late'; if (/ليل|night/i.test(s)) shift = 'Night';
    const R = M.roster(st);
    if (/أوف|اوف|off|إجاز|اجاز|leave/i.test(s)) {
      const l = R.filter((e) => (!shift || e.shift === shift) && ['OFF', 'V'].includes(M.attOf(e, date).c));
      return l.length ? `${L('أوف وإجازات', 'Off & leave')} ${dname} (${l.length}):\n` + l.map((e) => `• ${e.name} · ${M.shiftName(e.shift)} · ${M.codeName(M.attOf(e, date).c)}`).join('\n') : L(`ما فيه أحد أوف ${dname}`, `Nobody is off ${dname}`);
    }
    if (/غايب|غياب|absent/i.test(s)) { const l = R.filter((e) => M.attOf(e, date).c === 'A'); return l.length ? `${L('الغياب', 'Absent')} ${dname}:\n` + l.map((e) => `• ${e.name} · ${M.shiftName(e.shift)}`).join('\n') : L(`ما فيه غياب مسجل ${dname}`, `No absences recorded ${dname}`); }
    if (/كم|حاضر|حضور|present|how many/i.test(s)) {
      const sh = shift ? [shift] : M.SHIFTS; const c = M.shiftsCfg(st);
      return sh.map((x) => `${M.shiftName(x)}: ${M.shiftCount(x, date, st)} ${L('حاضر', 'present')} (${L('الحد الأدنى', 'min')} ${c[x].min})`).join('\n');
    }
    if (/شهاد|certif/i.test(s)) {
      const cs = M.get('cert', 'all') || {};
      const l = R.map((e) => ({ e, s: M.certState(cs[e.id]), x: cs[e.id] })).filter((r) => ['expired', 'soon', 'none'].includes(r.s));
      return l.length ? L('الشهادات اللي تحتاج إجراء:', 'Certificates needing action:') + '\n' + l.map((r) => `• ${r.e.name} · ${r.s === 'expired' ? L('منتهية', 'expired') : r.s === 'soon' ? L('تنتهي', 'expires') + ' ' + M.fmt(r.x.expiry) : L('ما فيه', 'none')}`).join('\n') : L('كل الشهادات سارية ✓', 'All certificates valid ✓');
    }
    if (/مهام|مهمة|متأخر|task|late/i.test(s)) {
      const l = M.mizanTasks(st, M.weekStart(today)).filter((t) => !t.done && t.due < today && (S.me.role !== 'tl' || t.shift === S.me.shift));
      return l.length ? L('المهام المتأخرة:', 'Late tasks:') + '\n' + l.map((t) => `• ${t.title} · ${M.shiftName(t.shift)} · ${M.fmt(t.due)}`).join('\n') : L('ما فيه مهام متأخرة ✓', 'No late tasks ✓');
    }
    if (/طلب|request/i.test(s)) { const l = M.list('request').filter((r) => ['open', 'approved', 'doing'].includes(r.status)); return l.length ? L('الطلبات المفتوحة:', 'Open requests:') + '\n' + l.map((r) => `• ${r.title} · ${M.rType(r.type)}`).join('\n') : L('ما فيه طلبات مفتوحة', 'No open requests'); }
    if (/حرار|temp/i.test(s)) { const l = M.list('temp').filter((r) => r.date >= M.addDays(today, -2)).sort((a, b) => (b.date + b.shift).localeCompare(a.date + a.shift)); const bad = l.filter((r) => (r.fridge != null && (r.fridge < 0 || r.fridge > 5)) || (r.freezer != null && r.freezer > -18)); return `${L('قراءات آخر يومين', 'Readings in the last 2 days')}: ${l.length}\n${bad.length ? L('برا النطاق', 'Out of range') + ':\n' + bad.map((r) => `• ${M.fmt(r.date)} ${M.shiftName(r.shift)} · ${L('ثلاجة', 'fridge')} ${r.fridge ?? '—'} · ${L('فريزر', 'freezer')} ${r.freezer ?? '—'}`).join('\n') : L('كلها داخل النطاق ✓', 'All within range ✓')}`; }
    if (/حدث|أحداث|الجاي|event|upcoming/i.test(s)) { const l = M.list('event').filter((e) => (e.end || e.date) >= today).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 6); return l.length ? l.map((e) => `• ${M.fmt(e.date)} · ${e.title}`).join('\n') : L('ما فيه أحداث جاية', 'No upcoming events'); }
    if (/حد|أدنى|minimum/i.test(s)) { const b = M.belowMin(date, st); return b.length ? L('تحت الحد الأدنى', 'Below minimum') + ` ${dname}: ` + b.map(M.shiftName).join('، ') : L(`كل الورديات فوق الحد الأدنى ${dname} ✓`, `All shifts at or above minimum ${dname} ✓`); }
    if (/مين|who/i.test(s) && /(TL|قائد|ليدر|lead)/i.test(s)) { return M.SHIFTS.map((x) => `${M.shiftName(x)}: ${R.filter((e) => e.shift === x && e.role === 'tl').map((e) => e.name).join('، ') || '—'}`).join('\n'); }
    return L('ما فهمت السؤال. جرّب واحد من هذي:', 'I did not get that. Try one of these:');
  };
  const SUG = () => [L('مين أوف بكرة؟', 'Who is off tomorrow?'), L('كم حاضر الصباحي؟', 'How many present in the morning?'), L('وش الشهادات اللي تنتهي؟', 'Which certificates expire?'), L('المهام المتأخرة', 'Late tasks'), L('مين غايب اليوم؟', 'Who is absent today?'), L('الحرارة', 'Temperature'), L('وش الأحداث الجاية؟', 'Upcoming events?')];
  A.mamar = () => {
    const draw = (ov) => { const c = ov.querySelector('.chat'); c.innerHTML = (chat.length ? chat : [{ a: L('أهلًا، أنا ممر. أجاوب من بيانات الستور نفسه بدون إنترنت أو مفاتيح.', 'Hi, I am Mamar. I answer from your store’s own data, no internet or keys needed.') }]).map((m) => `${m.q ? `<div class="bubble u">${esc(m.q)}</div>` : ''}<div class="bubble a">${esc(m.a)}</div>`).join(''); c.scrollTop = c.scrollHeight; };
    M.dialog({
      title: `${M.icon('chat')} ${L('ممر', 'Mamar')}`,
      body: `<div class="chat"></div><div class="chips">${SUG().map((q) => `<button class="chip" data-q="${esc(q)}">${esc(q)}</button>`).join('')}</div>`,
      foot: `<input id="mq" style="flex:1" placeholder="${L('اسأل عن الستور…', 'Ask about the store…')}"><button class="btn pri" id="ms" aria-label="${L('إرسال', 'Send')}">${M.icon('send')}</button>`,
      onOpen: (ov) => {
        draw(ov);
        const send = (q) => { if (!q) return; chat.push({ q, a: ask(q) }); ov.querySelector('#mq').value = ''; draw(ov); };
        ov.querySelector('#ms').onclick = () => send(ov.querySelector('#mq').value.trim());
        ov.querySelector('#mq').onkeydown = (e) => { if (e.key === 'Enter') send(e.target.value.trim()); };
        ov.querySelectorAll('[data-q]').forEach((b) => (b.onclick = () => send(b.dataset.q)));
      },
    });
  };
  M.mamarAsk = ask;

  // ================= ACCOUNTS =================
  let memCache = null;
  M.loadMembers = async (force) => { if (!memCache || force) { try { memCache = await D.members(); } catch (e) { memCache = []; M.toast(M.errText(e), true); } } return memCache; };
  P.accounts = () => {
    setTimeout(async () => {
      const [list, dir] = await Promise.all([M.loadMembers(true), S.me.role !== 'tl' ? D.directory().catch(() => []) : []]);
      M.storesList = await D.stores().catch(() => M.storesList || []);
      const el = document.getElementById('accBody'); if (!el) return;
      const sorted = list.sort((a, b) => ['mgr', 'sup', 'tl'].indexOf(a.role) - ['mgr', 'sup', 'tl'].indexOf(b.role) || (a.store || '').localeCompare(b.store || '') || a.name.localeCompare(b.name));
      el.innerHTML = `<div class="card"><div class="card-h"><h2>${L('الحسابات', 'Accounts')} (${list.length})</h2><button class="btn pri sm grow" data-act="accAdd">${M.icon('plus')} ${L('حساب جديد', 'New account')}</button>${S.me.role === 'mgr' ? `<button class="btn sm" data-act="storeAdd">${M.icon('store')} ${L('ستور جديد', 'New store')}</button>` : ''}</div>
        <div class="scroll"><table><tr><th>${L('الاسم', 'Name')}</th><th>${L('رقم الموظف', 'Emp. no.')}</th><th>${L('الدور', 'Role')}</th><th>${L('الستور', 'Store')}</th><th>${L('الوردية', 'Shift')}</th><th>${L('آخر ظهور', 'Last seen')}</th><th></th></tr>
        ${sorted.map((m) => `<tr style="${m.active ? '' : 'opacity:.5'}"><td>${bdi(m.name)}${m.active ? '' : ` <span class="pill bad">${L('موقوف', 'Suspended')}</span>`}</td><td class="ltr num">${esc(m.emp_id)}</td><td>${M.roleName(m.role)}</td><td>${esc(m.store ? M.storeName(m.store) : '—')}</td><td>${m.shift ? M.shiftName(m.shift) : '—'}</td><td class="small muted">${m.last_seen ? M.ago(m.last_seen) : '—'}</td><td>${m.emp_id !== S.me.emp_id && (S.me.role === 'mgr' || m.role === 'tl') ? `<button class="btn sm" data-act="accMenu" data-e="${esc(m.emp_id)}">${L('إدارة', 'Manage')}</button>` : ''}</td></tr>`).join('')}</table></div></div>
        ${dir.length ? `<div class="card"><div class="card-h"><h2>${L('دليل الستورات', 'Store directory')}</h2><span class="grow muted small">${L('اسم كل ستور ومشرفه الحالي', 'Each store and its current supervisor')}</span></div><div class="grid g3">${dir.map((d) => `<div class="it"><span>${M.icon('store')}</span><div class="b"><b>${esc(d.store_name)}</b><small>${d.supervisor ? bdi(d.supervisor) : L('بدون مشرف', 'No supervisor')}</small></div></div>`).join('')}</div></div>` : ''}`;
    });
    return `<div class="ph"><div><h1>${L('الحسابات', 'Accounts')}</h1><p class="sub">${S.me.role === 'sup' ? L('تضيف قادة ستورك، وتعطيهم الرمز بنفسك', 'Add your store’s leaders and hand them their code yourself') : L('المدير يضيف ستورات ومشرفين وقادة ومدراء', 'Managers add stores, supervisors, leaders and managers')}</p></div></div><div id="accBody" class="grid">${M.empty(L('يحمّل…', 'Loading…'))}</div>`;
  };
  const newCode = () => String(Math.floor(100000 + Math.random() * 900000));
  const appUrl = () => location.origin + location.pathname;
  const waMsg = (m, code) => L(`أهلًا ${m.name}\nهذا دخولك على مرر:\n${appUrl()}\nرقم الموظف: ${m.emp_id}\nالرمز: ${code}\nغيّر الرمز من قائمة اسمك بعد أول دخول.`, `Hi ${m.name}\nYour Merar sign-in:\n${appUrl()}\nEmployee no.: ${m.emp_id}\nCode: ${code}\nChange the code from your name menu after the first sign-in.`);
  const showCode = (m, code) => {
    const msg = waMsg(m, code);
    M.dialog({ title: L('رمز الدخول', 'Sign-in code'), body: `<div class="score ltr" style="text-align:center;letter-spacing:.2em">${code}</div><textarea readonly style="min-height:150px">${esc(msg)}</textarea><p class="muted small" style="margin:0">${L('الرمز يطلع مرة وحدة بس. أرسله للشخص بنفسك.', 'The code shows only once. Send it to the person yourself.')}</p>`,
      foot: `<button class="btn" id="cp">${M.icon('copy')} ${L('نسخ', 'Copy')}</button><a class="btn pri" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(msg)}">${M.icon('wa')} ${L('واتساب', 'WhatsApp')}</a>`,
      onOpen: (ov) => (ov.querySelector('#cp').onclick = () => M.copy(msg)) });
  };
  A.accAdd = () => {
    const isMgr = S.me.role === 'mgr';
    const stores = M.storesList || [];
    M.dialog({
      title: L('حساب جديد', 'New account'),
      body: `<div class="row"><label class="f">${L('رقم الموظف', 'Employee no.')}<input name="emp_id" class="ltr" inputmode="numeric"></label><label class="f">${L('الاسم', 'Name')}<input name="name"></label></div>
        <div class="row"><label class="f">${L('الدور', 'Role')}<select name="role">${isMgr ? `<option value="tl">${M.roleName('tl')}</option><option value="sup">${M.roleName('sup')}</option><option value="mgr">${M.roleName('mgr')}</option>` : `<option value="tl">${M.roleName('tl')}</option>`}</select></label>
        <label class="f">${L('الستور', 'Store')}<select name="store">${isMgr ? stores.map((s) => `<option value="${esc(s.code)}" ${s.code === S.store ? 'selected' : ''}>${esc(s.name)} (${esc(s.code)})</option>`).join('') : `<option value="${esc(S.me.store)}">${esc(S.me.store_name || S.me.store)}</option>`}</select></label>
        <label class="f">${L('الوردية', 'Shift')}<select name="shift"><option value="">—</option>${M.SHIFTS.map((s) => `<option value="${s}">${M.shiftName(s)}</option>`).join('')}</select></label></div>
        ${isMgr && !stores.length ? `<p class="err">${L('أضف ستور أول', 'Add a store first')}</p>` : ''}`,
      foot: `<button class="btn" data-close>${L('إلغاء', 'Cancel')}</button><button class="btn pri" id="ok">${L('إنشاء وتوليد رمز', 'Create & generate code')}</button>`,
      onOpen: (ov, close) => ov.querySelector('#ok').onclick = async () => {
        const f = M.form(ov); if (!f.emp_id || !f.name) return M.toast(L('اكتب الرقم والاسم', 'Enter number and name'), true);
        if (f.role === 'tl' && !f.shift) return M.toast(L('اختر وردية القائد', 'Choose the leader’s shift'), true);
        const code = newCode();
        try { await D.addMember({ ...f, code }); close(); showCode(f, code); M.render(); } catch (e) { M.toast(M.errText(e), true); }
      },
    });
  };
  A.accMenu = async (el) => {
    const m = (await M.loadMembers()).find((x) => x.emp_id === el.dataset.e);
    M.popMenu(el, `<div class="who"><b>${bdi(m.name)}</b><small>${M.roleName(m.role)}</small></div>
      <button data-act="accCode" data-e="${esc(m.emp_id)}">${M.icon('key')}${L('رمز جديد (يطلّعه من أجهزته)', 'New code (signs out old devices)')}</button>
      <button data-act="accEdit" data-e="${esc(m.emp_id)}">${M.icon('users')}${L('تعديل', 'Edit')}</button>
      <button data-act="accActive" data-e="${esc(m.emp_id)}" data-a="${m.active ? 0 : 1}">${M.icon(m.active ? 'x' : 'check')}${m.active ? L('إيقاف الحساب', 'Suspend') : L('تفعيل الحساب', 'Reactivate')}</button>`);
  };
  A.accCode = async (el) => { const m = (await M.loadMembers()).find((x) => x.emp_id === el.dataset.e); const code = newCode(); try { await D.setCode(m.emp_id, code); showCode(m, code); } catch (e) { M.toast(M.errText(e), true); } };
  A.accActive = async (el) => { try { await D.setActive(el.dataset.e, el.dataset.a === '1'); M.toast(el.dataset.a === '1' ? L('تفعّل', 'Reactivated') : L('انوقف الحساب وانقطع دخوله', 'Suspended; access cut')); M.render(); } catch (e) { M.toast(M.errText(e), true); } };
  A.accEdit = async (el) => {
    const m = (await M.loadMembers()).find((x) => x.emp_id === el.dataset.e);
    M.dialog({ title: L('تعديل حساب', 'Edit account'), body: `<label class="f">${L('الاسم', 'Name')}<input name="name" value="${esc(m.name)}"></label>${m.role !== 'mgr' ? `<div class="row"><label class="f">${L('الوردية', 'Shift')}<select name="shift"><option value="">—</option>${M.SHIFTS.map((s) => `<option value="${s}" ${s === m.shift ? 'selected' : ''}>${M.shiftName(s)}</option>`).join('')}</select></label>${S.me.role === 'mgr' ? `<label class="f">${L('الستور', 'Store')}<select name="store">${(M.storesList || []).map((s) => `<option value="${esc(s.code)}" ${s.code === m.store ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select></label>` : ''}</div>` : ''}`,
      foot: `<button class="btn" data-close>${L('إلغاء', 'Cancel')}</button><button class="btn pri" id="ok">${L('حفظ', 'Save')}</button>`,
      onOpen: (ov, close) => ov.querySelector('#ok').onclick = async () => { try { await D.updateMember(m.emp_id, M.form(ov)); close(); M.render(); } catch (e) { M.toast(M.errText(e), true); } } });
  };
  A.storeAdd = () => {
    M.dialog({ title: L('ستور جديد', 'New store'), body: `<div class="row"><label class="f">${L('رمز الستور', 'Store code')}<input name="code" class="ltr" placeholder="QRA1"></label><label class="f">${L('الاسم', 'Name')}<input name="name"></label><label class="f">${L('المدينة', 'City')}<input name="city" value="Riyadh"></label></div>`,
      foot: `<button class="btn" data-close>${L('إلغاء', 'Cancel')}</button><button class="btn pri" id="ok">${L('إضافة', 'Add')}</button>`,
      onOpen: (ov, close) => ov.querySelector('#ok').onclick = async () => { const f = M.form(ov); if (!f.code || !f.name) return M.toast(L('اكتب الرمز والاسم', 'Enter code and name'), true); try { await D.addStore(f.code.toUpperCase(), f.name, f.city); M.storesList = await D.stores(); close(); M.render(); } catch (e) { M.toast(M.errText(e), true); } } });
  };

  // ================= MANAGER DASHBOARD =================
  M.health = (st) => {
    const today = M.today();
    const days = [...Array(14)].map((_, i) => M.addDays(today, -14 + i));
    const rates = days.map((d) => M.dayStats(d, st).rate).filter((x) => x != null);
    const att = rates.length ? rates.reduce((a, b) => a + b, 0) / rates.length : null;
    let due = 0, onTime = 0;
    for (const wk of [M.weekStart(M.addDays(today, -7)), M.weekStart(today)]) for (const t of M.mizanTasks(st, wk)) if (t.due && t.due <= today) { due++; if (t.done && (!t.doneAt || t.doneAt <= t.due)) onTime++; }
    const miz = due ? (onTime / due) * 100 : null;
    const au = D.list(st, 'audit').sort((a, b) => b.date.localeCompare(a.date))[0];
    const aud = au ? au.score : null;
    const openI = D.list(st, 'incident').filter((i) => i.status === 'open');
    const iss = Math.max(0, 100 - openI.reduce((a, i) => a + (i.sev === 'high' ? 25 : i.sev === 'med' ? 15 : 10), 0));
    const parts = [[att, 35], [miz, 25], [aud, 20], [iss, 20]].filter(([v]) => v != null);
    const w = parts.reduce((a, [, x]) => a + x, 0);
    const score = w ? parts.reduce((a, [v, x]) => a + v * x, 0) / w : null;
    return { att, miz, aud, open: openI.length, score, days, openReq: D.list(st, 'request').filter((r) => ['open', 'approved', 'doing'].includes(r.status)).length };
  };
  const heatCol = (v) => v == null ? 'var(--hover)' : v < 80 ? '#dbe8fb' : v < 90 ? '#9cc3f2' : v < 95 ? '#5a9be8' : v < 98 ? '#257de0' : '#1559b0';
  P.hq = () => {
    const stores = (M.storesList || []).filter((s) => s.active !== false);
    if (!stores.length) return `<div class="ph"><div><h1>${L('لوحة المدير', 'HQ')}</h1></div></div><div class="card">${M.empty(L('ما فيه ستورات بعد. أضف أول ستور من الحسابات.', 'No stores yet. Add your first store in Accounts.'))}<div class="row" style="justify-content:center;margin-top:12px"><button class="btn pri" data-act="storeAdd">${M.icon('plus')} ${L('ستور جديد', 'New store')}</button></div></div>`;
    const staleNote = (code) => {
      const rows = ((D.get(code, 'att', 'sheet') || {}).rows) || {};
      let last = '';
      Object.values(rows).forEach((r) => Object.entries(r).forEach(([d, c]) => { if (c && c.code && d > last) last = d; }));
      if (!last) return `<small style="color:var(--warn);font-weight:600">${L('معلومات غير محدثة', 'Not updated')}</small>`;
      const age = Math.round((new Date(M.today()) - new Date(last)) / 864e5);
      return age > 2 ? `<small style="color:var(--warn);font-weight:600">${L('معلومات غير محدثة · آخر حضور', 'Not updated · last attendance')} ${M.fmt(last)}</small>` : `<small class="muted">${L('آخر حضور', 'Last attendance')} ${M.fmt(last)}</small>`;
    };
    // last three finished shifts of a store and whether its team leader sent the handover
    const hoNote = (code) => {
      if (!M.handoverStatus) return '';
      const now = new Date(), cfg = M.shiftsCfg(code), slots = [];
      for (const back of [0, 1, 2]) {
        const d = M.addDays(M.today(), -back);
        for (const sh of M.SHIFTS) {
          const c = cfg[sh]; const a = new Date(`${d}T${c.from}:00`); let z = new Date(`${d}T${c.to}:00`);
          if (z <= a) z = new Date(z.getTime() + 864e5);
          if (z <= now) slots.push({ d, sh, z });
        }
      }
      const last = slots.sort((a, b) => b.z - a.z).slice(0, 3).reverse();
      const mark = { sent: ['✓', 'ok'], saved: ['●', 'warn'], edited: ['●', 'warn'], none: ['✗', 'bad'] };
      return `<small style="display:flex;gap:8px;flex-wrap:wrap"><span class="muted">${L('التسليم', 'Handover')}</span>${last.map(({ d, sh }) => { const [t, c] = mark[M.handoverStatus(D.get(code, 'handover', `${d}~${sh}`))]; return `<span style="color:var(--${c});font-weight:600" title="${M.fmt(d)}">${M.shiftName(sh)} ${t}</span>`; }).join('')}</small>`;
    };
    const H = stores.map((s) => ({ s, h: M.health(s.code) }));
    const avg = (k) => { const v = H.map((x) => x.h[k]).filter((x) => x != null); return v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length) : '—'; };
    const openAll = H.reduce((a, x) => a + x.h.open, 0);
    const days = H[0].h.days;
    const heat = `<div class="heat" style="grid-template-columns:120px repeat(${days.length},minmax(18px,1fr))"><span></span>${days.map((d) => `<span class="d">${M.fmt(d, { day: 'numeric' })}</span>`).join('')}${H.map(({ s }) => `<span class="n">${esc(s.name)}</span>${days.map((d) => { const r = M.dayStats(d, s.code).rate; return `<span class="c" style="background:${heatCol(r)};color:${r != null && r >= 90 ? '#fff' : '#11261a'}" data-tip="${esc(s.name)} · ${M.fmt(d)} · ${r ?? '—'}%">${r ?? ''}</span>`; }).join('')}`).join('')}</div>
      <div class="row small muted" style="margin-top:8px;gap:12px">${[['<80', 70], ['80', 85], ['90', 92], ['95', 96], ['98+', 99]].map(([t, v]) => `<span style="display:inline-flex;gap:5px;align-items:center"><i style="width:14px;height:14px;border-radius:4px;background:${heatCol(v)};display:inline-block"></i>${t}</span>`).join('')}</div>`;
    const pulse = [];
    for (const [k, d] of Object.entries(D.docs)) { const [st, kind] = k.split('|'); if (d.updated_by && d.updated_by !== 'seed' && ['task', 'mzw', 'handover', 'temp', 'incident', 'request', 'event', 'audit', 'sched', 'att', 'cert'].includes(kind)) pulse.push({ st, kind, at: d.updated_at, by: d.by_name || d.updated_by }); }
    pulse.sort((a, b) => b.at.localeCompare(a.at));
    const KN = { mzw: L('ميزان', 'Mizan'), handover: L('تسليم وردية', 'handover'), temp: L('حرارة', 'temperature'), incident: L('مشكلة', 'issue'), request: L('طلب', 'request'), event: L('حدث', 'event'), audit: L('أوديت', 'audit'), sched: L('الجدول', 'schedule'), att: L('ملف الحضور', 'attendance file'), cert: L('شهادات', 'certificates'), task: L('مهمة', 'task') };
    const today = M.today();
    const upcoming = H.flatMap(({ s }) => D.list(s.code, 'event').filter((e) => (e.end || e.date) >= today).map((e) => ({ ...e, sn: s.name }))).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 8);
    const reqs = H.flatMap(({ s }) => D.list(s.code, 'request').map((r) => ({ ...r, store: s.code }))).filter((r) => ['open', 'approved', 'doing'].includes(r.status)).sort((a, b) => (b.date || '').localeCompare(a.date || ''));
    const f = (v) => (v == null ? '—' : Math.round(v) + '%');
    return `<section class="hero"><div><h1>${L('لوحة المدير', 'HQ dashboard')}</h1><p>${L('كل الستورات بنظرة وحدة', 'Every store at a glance')} · ${M.fmt(today, { weekday: 'long', day: 'numeric', month: 'long' })}</p></div>
      <div class="hs" style="grid-template-columns:repeat(5,auto)"><div><b>${stores.length}</b><small>${L('ستورات', 'Stores')}</small></div><div><b>${avg('att')}%</b><small>${L('الحضور', 'Attendance')}</small></div><div><b>${avg('miz')}%</b><small>${L('إنجاز ميزان', 'Mizan on time')}</small></div><div><b>${avg('aud')}</b><small>${L('متوسط الأوديت', 'Avg audit')}</small></div><div><b>${openAll}</b><small>${L('مشاكل مفتوحة', 'Open issues')}</small></div></div></section>
      <div class="grid g3">${H.sort((a, b) => (a.h.score ?? 0) - (b.h.score ?? 0)).map(({ s, h }) => `<button class="sc" data-act="hqStore" data-st="${esc(s.code)}"><div style="display:flex;flex-direction:column;align-items:center;gap:4px">${M.ring(h.score)}</div><div class="b"><b>${esc(s.name)}</b><small class="ltr" style="text-align:start">${esc(s.code)}</small><small>${L('حضور', 'Att.')} ${f(h.att)} · ${L('ميزان', 'Mizan')} ${f(h.miz)} · ${L('أوديت', 'Audit')} ${h.aud ?? '—'} · ${L('مشاكل', 'Issues')} ${h.open}</small>${staleNote(s.code)}${hoNote(s.code)}</div></button>`).join('')}</div>
      <p class="muted small" style="margin:-6px 0 0">${L('حلقة الصحة من 100: الحضور 35% · إنجاز ميزان في وقته 25% · الأوديت 20% · المشاكل 20%. أخضر 85 وفوق، أصفر 70 لين 84، أحمر تحت 70.', 'Health ring out of 100: attendance 35% · Mizan on time 25% · audit 20% · issues 20%. Green 85+, amber 70–84, red under 70.')}</p>
      <div class="card"><div class="card-h"><h2>${L('خريطة الحضور آخر 14 يوم', 'Attendance heatmap, last 14 days')}</h2></div><div style="overflow-x:auto">${heat}</div></div>
      <div class="card"><div class="card-h"><h2>${L('جدول مقارنة', 'Comparison')}</h2></div><div class="scroll"><table><tr><th>${L('الستور', 'Store')}</th><th>${L('الصحة', 'Health')}</th><th>${L('الحضور', 'Attendance')}</th><th>${L('ميزان', 'Mizan')}</th><th>${L('الأوديت', 'Audit')}</th><th>${L('مشاكل مفتوحة', 'Open issues')}</th></tr>${H.map(({ s, h }) => `<tr><td><button class="btn ghost sm" data-act="hqStore" data-st="${esc(s.code)}">${esc(s.name)}</button></td><td><b style="color:${h.score >= 85 ? 'var(--ok)' : h.score >= 70 ? 'var(--warn)' : 'var(--bad)'}">${h.score == null ? '—' : Math.round(h.score)}</b></td><td>${f(h.att)}</td><td>${f(h.miz)}</td><td>${h.aud ?? '—'}</td><td>${h.open}</td></tr>`).join('')}</table></div></div>
      <div class="grid g2"><div class="card"><div class="card-h"><h2><span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:#2fb67c;margin-inline-end:6px"></span>${L('النبض المباشر', 'Live pulse')}</h2></div>${pulse.length ? `<div class="feed">${pulse.slice(0, 20).map((p) => `<div><b>${bdi(p.by)}</b> · ${KN[p.kind] || p.kind} <small>· ${esc(M.storeName(p.st))} · ${M.ago(p.at)}</small></div>`).join('')}</div>` : M.empty(L('أول ما يشتغل الفريق تطلع الحركات هنا', 'Team activity shows up here'))}</div>
      <div class="card"><div class="card-h"><h2>${L('الأحداث الجاية', 'Upcoming events')}</h2></div>${upcoming.length ? `<div class="list">${upcoming.map((e) => `<div class="it"><span class="pill ${e.sev === 'critical' ? 'bad' : e.sev === 'high' ? 'warn' : 'info'}">${M.fmt(e.date, { day: 'numeric', month: 'short' })}</span><div class="b"><b>${esc(e.title)}</b><small>${esc(e.sn)}</small></div></div>`).join('')}</div>` : M.empty(L('ما فيه أحداث', 'No events'))}</div></div>`;
  };
  A.hqStore = (el) => {
    const st = el.dataset.st; const s = (M.storesList || []).find((x) => x.code === st);
    const h = M.health(st); const today = M.today();
    const days = [...Array(14)].map((_, i) => M.addDays(today, -13 + i));
    const T = [['att', L('الحضور والغياب', 'Attendance')], ['perf', L('الأداء', 'Performance')], ['iss', L('المشاكل', 'Issues')], ['ho', L('تسليم الورديات', 'Handovers')], ['ev', L('الأحداث', 'Events')], ['notes', L('الملاحظات', 'Notes')], ['audit', L('القولدن أوديت', 'Golden audit')]];
    const body = (t) => {
      if (t === 'att') { const R = M.roster(st); const abs = R.map((e) => ({ e, n: days.filter((d) => M.attOf(e, d, st).c === 'A').length })).filter((x) => x.n).sort((a, b) => b.n - a.n); return `<div class="scroll"><table><tr><th>${L('اليوم', 'Day')}</th><th>${L('حاضر', 'Present')}</th><th>${L('غياب', 'Absent')}</th><th>${L('أوف/إجازة', 'Off/leave')}</th><th>%</th><th>${L('تحت الحد', 'Below min')}</th></tr>${days.slice().reverse().map((d) => { const x = M.dayStats(d, st); const b = M.belowMin(d, st); return `<tr><td>${M.fmt(d)}</td><td>${x.present}</td><td style="${x.absent ? 'color:var(--bad);font-weight:700' : ''}">${x.absent}</td><td>${x.off + x.leave}</td><td>${x.rate ?? '—'}</td><td>${b.map(M.shiftName).join('، ') || '—'}</td></tr>`; }).join('')}</table></div><h3 style="margin-top:12px">${L('الأكثر غيابًا', 'Most absences')}</h3>${abs.length ? `<div class="chips">${abs.slice(0, 10).map((x) => `<span class="pill bad">${bdi(x.e.name)} · ${x.n}</span>`).join('')}</div>` : '—'}`; }
      if (t === 'perf') { const ho = D.list(st, 'handover').filter((x) => x.date >= M.addDays(today, -7)); const avg = (k) => ho.length ? Math.round((ho.reduce((a, x) => a + (+x[k] || 0), 0) / ho.length) * 10) / 10 : '—'; const reps = M.SHIFTS.map((sh) => ({ sh, r: (D.get(st, 'mzw', `${M.weekStart(today)}~${sh}`) || {}).report || {}, rt: D.get(st, 'mzt', `${M.weekStart(M.addDays(today, -7))}~${sh}`) })); return `<div class="grid g4"><div class="kpi"><b>${h.score == null ? '—' : Math.round(h.score)}</b><small>${L('الصحة', 'Health')}</small></div><div class="kpi"><b>${h.miz == null ? '—' : Math.round(h.miz) + '%'}</b><small>${L('ميزان في وقته', 'Mizan on time')}</small></div><div class="kpi"><b>${avg('short')}</b><small>Short / ${L('شفت', 'shift')}</small></div><div class="kpi"><b>${avg('skip')}</b><small>Skip / ${L('شفت', 'shift')}</small></div></div><div class="list" style="margin-top:12px">${reps.map(({ sh, r, rt }) => `<div class="it"><span class="pill sh-${sh}">${M.shiftName(sh)}</span><div class="b"><b>HC ${r.HC ?? '—'} · UPH ${r.UPH ?? '—'} · Short ${r.Short ?? '—'} · Skip ${r.Skip ?? '—'}</b><small>${r.sentAt ? L('تقرير الخميس انرسل', 'Thursday report sent') : L('تقرير الخميس ما انرسل', 'Thursday report not sent')}${rt && rt.scores ? ' · ' + L('تقييم الأسبوع الماضي', 'last rating') + ' ' + Math.round((Object.values(rt.scores).reduce((a, b) => a + b, 0) / 50) * 100) : ''}</small></div></div>`).join('')}</div>`; }
      if (t === 'req') { M.S.__st = st; return M.requestsHtml(D.list(st, 'request').map((r) => ({ ...r, store: st })).sort((a, b) => (b.date || '').localeCompare(a.date || '')), { allStores: true }); }
      if (t === 'iss') { const l = D.list(st, 'incident').sort((a, b) => (a.status === 'open' ? -1 : 1) - (b.status === 'open' ? -1 : 1)); return l.length ? `<div class="list">${l.map((i) => `<div class="it ${i.status === 'open' ? 'warn' : ''}"><div class="b"><b>${esc(i.title)}</b><small>${bdi(i.owner || '')} · ${M.fmt(i.date)}</small></div><span class="pill ${i.status === 'open' ? 'warn' : 'ok'}">${i.status === 'open' ? L('مفتوحة', 'Open') : L('محلولة', 'Solved')}</span></div>`).join('')}</div>` : M.empty('—'); }
      if (t === 'ho') { const l = D.list(st, 'handover').sort((a, b) => (b.date + b.shift).localeCompare(a.date + a.shift)).slice(0, 12); return l.length ? `<div class="list">${l.map((r) => { const bad = Object.values(r.checks || {}).filter((v) => v === 'bad').length; return `<div class="it ${bad ? 'warn' : ''}"><span class="pill sh-${r.shift}">${M.shiftName(r.shift)}</span><div class="b"><b>${M.fmt(r.date)}</b><small>${bad ? L(`${bad} ملاحظة`, `${bad} issues`) : '✓'} · ${L('الطلبات', 'Orders')} ${r.orders ?? '—'} · Short ${r.short ?? '—'} · Skip ${r.skip ?? '—'}${r.note ? ' · ' + esc(r.note) : ''}</small></div></div>`; }).join('')}</div>` : M.empty('—'); }
      if (t === 'ev') { const l = D.list(st, 'event').sort((a, b) => b.date.localeCompare(a.date)); return l.length ? `<div class="list">${l.map((e) => `<div class="it"><span class="pill">${M.fmt(e.date)}</span><div class="b"><b>${esc(e.title)}</b><small>${M.catName(e.cat)}</small></div></div>`).join('')}</div>` : M.empty('—'); }
      if (t === 'notes') { const l = D.list(st, 'note').sort((a, b) => (b.date || '').localeCompare(a.date || '')); return `<div class="row"><input id="noteIn" style="flex:1" placeholder="${L('اكتب ملاحظة عن الستور', 'Write a note about the store')}"><button class="btn pri" id="noteAdd">${L('إضافة', 'Add')}</button></div><div class="list" style="margin-top:10px">${l.map((n) => `<div class="it"><div class="b"><b>${esc(n.text)}</b><small>${M.fmt(n.date)}${n.by ? ' · ' + bdi(n.by) : ''}</small></div></div>`).join('') || M.empty('—')}</div>`; }
      if (t === 'audit') { const l = D.list(st, 'audit').sort((a, b) => b.date.localeCompare(a.date)); return l.length ? `<div class="list">${l.map((a) => `<div class="it"><span class="score" style="font-size:22px;color:${a.score >= 85 ? 'var(--ok)' : a.score >= 70 ? 'var(--warn)' : 'var(--bad)'}">${a.score}</span><div class="b"><b>${M.fmt(a.date, { day: 'numeric', month: 'long', year: 'numeric' })}</b><small>${(Object.values(a.items || {}).filter((x) => !x.ok).length)} ${L('بند غير مطابق', 'failed items')}</small></div></div>`).join('')}</div>` : M.empty('—'); }
      return '';
    };
    M.dialog({
      wide: true, title: `${esc(s ? s.name : st)} <span class="muted small ltr">${esc(st)}</span>`,
      body: `<div style="display:flex;gap:14px;align-items:center;flex-wrap:wrap">${M.ring(h.score, 72)}<div class="small">${L('حضور', 'Attendance')} ${h.att == null ? '—' : Math.round(h.att) + '%'} · ${L('ميزان', 'Mizan')} ${h.miz == null ? '—' : Math.round(h.miz) + '%'} · ${L('أوديت', 'Audit')} ${h.aud ?? '—'} · ${L('مشاكل مفتوحة', 'Open issues')} ${h.open}</div></div><div class="tabs" id="hqT">${T.map(([k, n], i) => `<button data-k="${k}" aria-pressed="${i === 0}">${n}</button>`).join('')}</div><div id="hqB">${body('att')}</div>`,
      foot: `<button class="btn" data-close>${L('إغلاق', 'Close')}</button><button class="btn pri" id="open">${M.icon('store')} ${L('افتح كل أقسام الستور', 'Open all store sections')}</button>`,
      onOpen: (ov, close) => {
        const bindNote = () => { const b = ov.querySelector('#noteAdd'); if (b) b.onclick = async () => { const v = ov.querySelector('#noteIn').value.trim(); if (!v) return; await M.put('note', M.uid(), { text: v, date: today, by: S.me.name }, { store: st }); ov.querySelector('#hqB').innerHTML = body('notes'); bindNote(); }; };
        ov.querySelector('#hqT').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; ov.querySelectorAll('#hqT button').forEach((x) => x.setAttribute('aria-pressed', x === b)); ov.querySelector('#hqB').innerHTML = body(b.dataset.k); bindNote(); };
        ov.querySelector('#open').onclick = () => { S.store = st; localStorage.setItem('merar.store', st); close(); M.go('home'); };
      },
    });
  };

  // ================= GUIDE =================
  const GUIDE = () => [
    ['home', L('الرئيسية', 'Home'), [L('أرقام اليوم: الحضور، الغياب، واللي تحت الحد الأدنى. وتحتها «اليوم بالأسماء».', "Today's numbers: present, absent and below minimum, with “Today by name” under it."), L('«المطلوب الحين» يجمع المهام المتأخرة والشهادات اللي تنتهي والتسليم اللي ما انكتب والحرارة اللي ما انسجلت.', '“Needs attention now” lists late tasks, expiring certificates, missing handovers and missing temperatures.'), L('ملف الحضور: اربط الرابط مرة وحدة، واسحب الملف على البطاقة. يطلع ملخص بعدد الصفوف وأي صف ما انقرأ وسببه.', 'Attendance file: link it once, then drop the file on the card. You get a summary of rows read and why any row was skipped.')]],
    ['cal', L('التقويم والأحداث', 'Calendar & events'), [L('المشرف يضيف حدث بتاريخ وتصنيف مثل عروض 11.11 أو زيارة أو جرد.', 'Supervisors add events with a date and category such as a sale, visit or count.'), L('الاقتراحات الجاهزة تضيف المواسم المعروفة بضغطة.', 'Suggestions add known seasons in one tap.'), L('القائد يشوف التقويم بدون أزرار تعديل.', 'Leaders see the calendar without edit buttons.')]],
    ['team', L('الفريق والتحضير', 'Team & attendance'), [L('الجدول: اختر الوردية، اضغط خانة الموظف واختر حاضر أو أوف أو إجازة أو غياب أو نقل لوردية ثانية.', 'Schedule: pick the shift, tap a cell and choose present, off, leave, absent or move.'), L('اضغط اسم الموظف تغير يوم أوفه لهالأسبوع.', 'Tap a name to change their off day for the week.'), L('التحضير السريع: الكل حاضر تلقائيًا، غيّر بس اللي يختلف واحفظ.', 'Quick attendance: everyone is present by default; change only the exceptions and save.'), L('الشهادات الصحية: فلتر «يحتاجون إجراء» مع نسخ القائمة.', 'Health certificates: “Need action” filter with copy list.')]],
    ['ops', L('العمليات', 'Operations'), [L('تسليم الوردية: قائد الفريق يعبّيه ويرسله بالإيميل (كل النقاط «سليم» من البداية، يغيّر بس اللي فيه ملاحظة) ويضغط «أرسلته». المدير والمشرف يشوفون حالة الشفتات الثلاثة ويحمّلون الملف.', 'Handover: the team leader fills it and emails it (every check starts as OK, only exceptions change) then taps “I sent it”. Managers and supervisors see the status of all three shifts and can download the file.'), L('الحرارة مرتين كل شفت، وأي قراءة برا النطاق تطلب رقم تذكرة.', 'Temperature twice per shift; out-of-range readings need a ticket number.')]],
    ['mizan', L('ميزان', 'Mizan'), [L('الأحد: المشرف يوزع مهام الأسبوع لوردية أو للكل، أو يختار من القالب، وبعدين يرسل الخطة.', 'Sunday: the supervisor assigns the week’s tasks (or picks from the template) and sends the plan.'), L('كل يوم: القائد يقفل المهمة بدليل: رقم تذكرة أو صورة أو ملاحظة.', 'Daily: the leader closes each task with evidence: ticket, photo or note.'), L('الخميس: القائد يعبي HC و UPH و Short و Skip وإنجازه والدعم اللي يحتاجه ويرسل.', 'Thursday: the leader fills HC, UPH, Short, Skip, achievements and support needed, then sends.'), L('السبت: المشرف يقيّم كل قائد على 10 بنود، والخطوات المتفق عليها تنضاف للأسبوع الجاي.', 'Saturday: the supervisor rates each leader on 10 items; agreed steps go into next week’s plan.')]],
    ['comp', L('الامتثال والقولدن أوديت', 'Compliance & audit'), [L('تواريخ تصاريح البلدية والدفاع المدني مع تنبيه قبلها بشهر.', 'Municipality and civil defense permit dates with a one-month alert.'), L('مكافحة الحشرات: اضغط الشهر تسجل الزيارة، والشهر اللي فات بدون زيارة يطلع أحمر.', 'Pest control: tap a month to log a visit; missed months turn red.'), L('القولدن أوديت: ست أقسام، كل بند مطابق أو غير مطابق، والنتيجة من 100 تطلع للمدير.', 'Golden audit: six sections, pass/fail per item, a score out of 100 for the manager.')]],
    ['punch', L('بصمتي والأوفر تايم', 'Punches & overtime'), [L('كل شخص يشوف بصماته من ملف الحضور مع التأخير والخروج المبكر.', 'Everyone sees their punches from the attendance file with late arrivals and early leaves.'), L('الأوفر تايم ينحسب على السقف اللي حدده المشرف.', 'Overtime is measured against the supervisor’s cap.')]],
    ['accounts', L('الحسابات', 'Accounts'), [L('المشرف يضيف قادة ستوره، والمدير يضيف أي أحد.', 'Supervisors add their leaders; managers add anyone.'), L('يتولد رمز من 6 أرقام مع رسالة واتساب جاهزة فيها الرابط ورقم الموظف والرمز.', 'A 6-digit code is generated with a ready WhatsApp message containing the link, employee number and code.'), L('رمز جديد يطلّع الشخص من أجهزته القديمة. الإيقاف بدل الحذف ويقطع الدخول فورًا.', 'A new code signs the person out of old devices. Suspend instead of delete; it cuts access immediately.')]],
    ['hq', L('لوحة المدير', 'HQ'), [L('حلقة صحة لكل ستور من 100، وخريطة حضور آخر 14 يوم، وجدول مقارنة، ونبض مباشر، والأحداث الجاية.', 'A health ring per store, a 14-day attendance heatmap, a comparison table, a live pulse and upcoming events.'), L('اضغط أي ستور تشوف سبع تبويبات، أو افتح كل أقسامه.', 'Tap a store for seven tabs, or open all its sections.')]],
    ['mamar', L('ممر', 'Mamar'), [L('اضغط زر ممر واسأل: مين أوف بكرة؟ كم حاضر الصباحي؟ وش الشهادات اللي تنتهي؟', 'Tap Mamar and ask: who is off tomorrow? how many present in the morning? which certificates expire?')]],
  ];
  const FAQ = () => [
    [L('نسيت الرمز؟', 'Forgot your code?'), L('المشرف أو المدير يعطيك رمز جديد من الحسابات. ما فيه استرجاع بالإيميل.', 'Your supervisor or manager issues a new code from Accounts. There is no email recovery.')],
    [L('انقفل حسابي', 'My account is locked'), L('بعد خمس محاولات غلط يقفل ربع ساعة. انتظر أو اطلب رمز جديد.', 'After five wrong tries it locks for 15 minutes. Wait or ask for a new code.')],
    [L('النت فصل', 'The internet dropped'), L('كمّل شغلك عادي. التعديلات تنحفظ على الجهاز وترتفع أول ما يرجع النت.', 'Keep working. Edits are saved on the device and upload when you are back online.')],
    [L('التحضير يختلف عن الملف', 'Quick attendance differs from the file'), L('الملف هو اللي يمشي دايمًا.', 'The file always wins.')],
    [L('كيف أثبت التطبيق على الجوال؟', 'How do I install the app?'), L('افتح الرابط في المتصفح، ومن القائمة اختر «إضافة للشاشة الرئيسية».', 'Open the link in the browser and choose “Add to Home Screen”.')],
    [L('ليش ما أشوف ستورات ثانية؟', 'Why can’t I see other stores?'), L('الصلاحيات من قاعدة البيانات: المشرف ستوره بس، والقائد ورديته من ميزان.', 'Permissions come from the database: supervisors see their store, leaders their shift in Mizan.')],
  ];
  P.guide = () => {
    const q = (S.tab.gq || '').trim().toLowerCase();
    const allowed = new Set(M.nav().map((x) => x[0]).concat(['mamar']));
    const g = GUIDE().filter(([id, t, steps]) => allowed.has(id) && (!q || (t + steps.join(' ')).toLowerCase().includes(q) || (q.includes('تحضير') && id === 'team')));
    return `<div class="ph"><div><h1>${L('الدليل', 'Guide')}</h1><p class="sub">${L('خطوات كل قسم والأسبوع النموذجي', 'Steps for each section and the typical week')}</p></div><label class="f" style="min-width:240px">${L('بحث', 'Search')}<input id="gq" value="${esc(S.tab.gq || '')}" placeholder="${L('مثل: تحضير', 'e.g. attendance')}"></label></div>
      <div class="card"><div class="card-h"><h2>${L('الأسبوع النموذجي', 'The typical week')}</h2></div><div class="grid g4">${[[L('الأحد', 'Sunday'), L('توزيع مهام ميزان وإرسال الخطة', 'Assign Mizan tasks and send the plan')], [L('كل يوم', 'Every day'), L('تحضير، تسليم، حرارة، وقفل المهام بدليل', 'Attendance, handover, temperature, close tasks with evidence')], [L('الخميس', 'Thursday'), L('القادة يرسلون تقاريرهم', 'Leaders send their reports')], [L('السبت', 'Saturday'), L('المشرف يقيّم القادة', 'Supervisor rates the leaders')]].map(([a, b]) => `<div class="kpi"><b style="font-size:17px">${a}</b><small>${b}</small></div>`).join('')}</div></div>
      <div class="grid g2">${g.map(([id, t, steps]) => `<div class="card"><div class="card-h"><h2>${t}</h2>${id !== 'mamar' ? `<a class="btn sm grow" href="#${id}">${L('افتح', 'Open')}</a>` : `<button class="btn sm grow" data-act="mamar">${L('افتح', 'Open')}</button>`}</div>${steps.map((s, i) => `<div class="guide-step"><b>${i + 1}.</b> ${s}</div>`).join('')}</div>`).join('') || M.empty(L('ما لقيت شي', 'Nothing found'))}</div>
      <div class="card"><div class="card-h"><h2>${L('الأسئلة الشائعة', 'FAQ')}</h2></div>${FAQ().filter(([a, b]) => !q || (a + b).toLowerCase().includes(q)).map(([a, b]) => `<details style="border-bottom:1px solid var(--line);padding:8px 0"><summary style="cursor:pointer;font-weight:600">${a}</summary><p class="muted" style="margin:6px 0 0">${b}</p></details>`).join('')}</div>`;
  };
  P.guide_after = (el) => { const i = el.querySelector('#gq'); if (!i) return; i.oninput = () => { S.tab.gq = i.value; clearTimeout(i._t); i._t = setTimeout(() => { M.render(); const n = document.getElementById('gq'); n.focus(); n.setSelectionRange(n.value.length, n.value.length); }, 250); }; };
})();
