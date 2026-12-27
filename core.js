/* مرر · core: helpers, language, shell, router, login, dialogs */
(function () {
  'use strict';
  const D = window.MerarData.db;
  const M = (window.Merar = { D, pages: {}, act: {} });

  // ---------- state ----------
  const S = (M.S = {
    lang: localStorage.getItem('merar.lang') || 'ar',
    theme: localStorage.getItem('merar.theme') || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'),
    store: localStorage.getItem('merar.store') || null,
    page: null, tab: {}, me: null,
  });
  const L = (M.L = (ar, en) => (S.lang === 'en' ? en : ar));
  const esc = (M.esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])));
  const bdi = (M.bdi = (s) => `<bdi>${esc(s)}</bdi>`);
  M.uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

  // ---------- dates ----------
  const pad = (n) => String(n).padStart(2, '0');
  const iso = (M.iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`);
  const parse = (M.parse = (s) => { const [y, m, d] = String(s).split('-').map(Number); return new Date(y, m - 1, d, 12); });
  M.today = () => iso(new Date());
  M.addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return iso(d); };
  M.weekStart = (s) => { const d = parse(s || M.today()); d.setDate(d.getDate() - d.getDay()); return iso(d); };
  M.dow = (s) => parse(s).getDay();
  M.daysBetween = (a, b) => Math.round((parse(b) - parse(a)) / 864e5);
  const loc = () => (S.lang === 'en' ? 'en-GB' : 'ar-u-ca-gregory-nu-latn');
  M.fmt = (s, o) => (s ? new Intl.DateTimeFormat(loc(), o || { weekday: 'short', day: 'numeric', month: 'short' }).format(parse(s)) : '');
  M.fmtTime = (t) => (t ? new Intl.DateTimeFormat(loc(), { hour: 'numeric', minute: '2-digit', day: 'numeric', month: 'short' }).format(new Date(t)) : '');
  M.dayName = (i) => [L('الأحد', 'Sun'), L('الإثنين', 'Mon'), L('الثلاثاء', 'Tue'), L('الأربعاء', 'Wed'), L('الخميس', 'Thu'), L('الجمعة', 'Fri'), L('السبت', 'Sat')][i];
  M.ago = (t) => {
    if (!t) return '';
    const m = Math.round((Date.now() - new Date(t)) / 6e4);
    if (m < 1) return L('الحين', 'just now');
    if (m < 60) return L(`قبل ${m} د`, `${m}m ago`);
    const h = Math.round(m / 60);
    if (h < 24) return L(`قبل ${h} س`, `${h}h ago`);
    return M.fmtTime(t);
  };

  // ---------- labels ----------
  M.SHIFTS = ['Early', 'Late', 'Night'];
  M.shiftName = (s) => ({ Early: L('صباحي', 'Morning'), Late: L('مسائي', 'Evening'), Night: L('ليلي', 'Night') }[s] || s || '—');
  M.roleName = (r) => ({ mgr: L('مدير', 'Manager'), sup: L('مشرف', 'Supervisor'), tl: L('قائد فريق', 'Team leader') }[r] || r);
  M.codeName = (c) => ({ P: L('حاضر', 'Present'), OFF: L('أوف', 'Off'), V: L('إجازة', 'Leave'), A: L('غياب', 'Absent'), MV: L('نقل', 'Moved') }[c] || c);

  // ---------- icons ----------
  const P = {
    home: 'M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z',
    cal: 'M4 5h16v15H4zM4 9h16M8 3v4M16 3v4',
    team: 'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 21v-1a6 6 0 0 1 12 0v1M16 3.5a4 4 0 0 1 0 7.5M22 21v-1a6 6 0 0 0-4-5.6',
    ops: 'M4 6h16M4 12h16M4 18h10',
    audit: 'M9 11l3 3 8-8M20 12v7a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1h11',
    comp: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z',
    mizan: 'M12 3v18M5 7h14M5 7l-3 7a3 3 0 0 0 6 0zM19 7l-3 7a3 3 0 0 0 6 0z',
    punch: 'M12 11v3M7 7a7 7 0 0 1 10 0M5 12a7 7 0 0 1 1-4M19 12c0 3-1 5-2 7M9 20c1-2 1-4 1-6a2 2 0 0 1 4 0c0 2 0 4-1 6',
    chat: 'M4 5h16v11H8l-4 4z',
    users: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21v-1a8 8 0 0 1 16 0v1',
    hq: 'M3 21V9l6-4v16M9 21V5l12 4v12M3 21h18M13 11h4M13 15h4',
    guide: 'M4 4h11a3 3 0 0 1 3 3v14H7a3 3 0 0 1-3-3zM18 17H7a3 3 0 0 0-3 3',
    req: 'M9 5H5v16h14V5h-4M9 3h6v4H9zM9 12h6M9 16h4',
    more: 'M5 12h.01M12 12h.01M19 12h.01',
    moon: 'M21 13A9 9 0 1 1 11 3a7 7 0 0 0 10 10z',
    sun: 'M12 4V2M12 22v-2M4 12H2M22 12h-2M5 5l1.5 1.5M17.5 17.5L19 19M5 19l1.5-1.5M17.5 6.5L19 5M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z',
    plus: 'M12 5v14M5 12h14', check: 'M5 12l5 5 9-10', x: 'M6 6l12 12M18 6L6 18',
    up: 'M12 16V4M6 10l6-6 6 6M4 20h16', copy: 'M8 8h12v12H8zM4 16V4h12', wa: 'M4 20l1.5-4A8 8 0 1 1 9 19z',
    out: 'M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10', key: 'M15 7a4 4 0 1 1-3.9 5H3v3h3v3h3v-3h2.1A4 4 0 0 1 15 7z',
    search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM21 21l-4.3-4.3', lang: 'M4 5h8M8 3v2M5 9c2 4 5 6 8 7M11 5c-1 4-4 8-7 10M13 21l4-9 4 9M14.5 18h5',
    temp: 'M10 13V5a2 2 0 1 1 4 0v8a4 4 0 1 1-4 0z', link: 'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1',
    back: 'M15 6l-6 6 6 6', send: 'M4 12l16-8-6 16-3-7z', store: 'M4 9l1-5h14l1 5M4 9v11h16V9M4 9h16M9 20v-6h6v6',
  };
  M.icon = (n, cls) => `<svg class="${cls || ''}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${P[n] || ''}"/></svg>`;
  M.logo = () => {
    const C = 2 * Math.PI * 150, seg = C / 3, gap = 22;
    const arc = (col, i) => `<circle cx="256" cy="256" r="150" fill="none" stroke="${col}" stroke-width="40" stroke-linecap="round" stroke-dasharray="${seg - gap} ${C - seg + gap}" stroke-dashoffset="${-(i * seg) + C / 4}" />`;
    let ticks = '';
    for (let i = 0; i < 12; i++) { const a = (i * Math.PI) / 6; ticks += `<line x1="${256 + 196 * Math.cos(a)}" y1="${256 + 196 * Math.sin(a)}" x2="${256 + 214 * Math.cos(a)}" y2="${256 + 214 * Math.sin(a)}" stroke="#c9a24d" stroke-width="12" stroke-linecap="round"/>`; }
    return `<svg viewBox="0 0 512 512" role="img" aria-label="مرر"><rect width="512" height="512" rx="110" fill="#0b5a3a"/>${ticks}${arc('#e2c47a', 0)}${arc('#f6efdd', 1)}${arc('#7fbf9a', 2)}<path d="M196 262l42 42 82-92" fill="none" stroke="#f6efdd" stroke-width="34" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  };

  // ---------- data shortcuts (current store) ----------
  M.st = () => S.store;
  M.get = (kind, id, store) => D.get(store || S.store, kind, id);
  M.list = (kind, store) => D.list(store || S.store, kind);
  M.put = async (kind, id, patch, opts = {}) => {
    try { await D.put(opts.store || S.store, kind, id, patch, opts); return true; }
    catch (e) { M.toast(errText(e), true); return false; }
  };
  M.can = (kind, id, store) => D.can(store || S.store, kind, id || 'x');
  M.cfg = (id, store) => M.get('cfg', id, store) || {};
  M.roster = (store) => {
    const list = (M.cfg('roster', store).list || []).filter((e) => !e.left);
    return list;
  };
  M.shiftsCfg = (store) => {
    const c = M.cfg('shifts', store);
    return {
      Early: { from: '07:00', to: '15:00', min: 6, ...(c.Early || {}) },
      Late: { from: '15:00', to: '23:00', min: 6, ...(c.Late || {}) },
      Night: { from: '23:00', to: '07:00', min: 3, ...(c.Night || {}) },
      otCap: c.otCap ?? 40,
    };
  };

  const ERR = {
    bad_login: ['رقم الموظف أو الرمز غلط', 'Wrong employee number or code'],
    locked: ['الحساب مقفل ربع ساعة بعد خمس محاولات غلط', 'Account locked for 15 minutes after 5 wrong tries'],
    inactive: ['الحساب موقوف، كلّم المشرف', 'Account suspended, contact your supervisor'],
    weak_code: ['الرمز لازم 4 خانات أو أكثر', 'Code must be 4+ digits'],
    exists: ['رقم الموظف موجود من قبل', 'Employee number already exists'],
    denied: ['ما عندك صلاحية لهذا', 'You do not have permission'],
    self: ['ما تقدر توقف حسابك بنفسك', 'You cannot suspend yourself'],
    already_setup: ['فيه مدير من قبل، سجّل دخول', 'A manager already exists, sign in'],
  };
  const errText = (M.errText = (e) => {
    const m = String(e && e.message ? e.message : e);
    for (const [k, v] of Object.entries(ERR)) if (m.includes(k)) return L(v[0], v[1]);
    if (/fetch|network|Failed/i.test(m)) return L('ما فيه اتصال، جرّب بعدين', 'No connection, try again later');
    if (/row-level/i.test(m)) return L(ERR.denied[0], ERR.denied[1]);
    return m;
  });

  // ---------- UI helpers ----------
  let toastT;
  M.toast = (msg, bad) => {
    const t = document.getElementById('toast');
    t.textContent = msg; t.className = 'toast' + (bad ? ' bad' : ''); t.hidden = false;
    clearTimeout(toastT); toastT = setTimeout(() => (t.hidden = true), 3200);
  };
  M.dialog = ({ title, body, foot, onOpen, wide }) => {
    const ov = document.createElement('div');
    ov.className = 'ov';
    ov.innerHTML = `<div class="dlg" role="dialog" aria-modal="true" style="${wide ? 'width:min(900px,100%)' : ''}"><div class="dlg-h"><h2>${title}</h2><button class="x" aria-label="${L('إغلاق', 'Close')}">×</button></div><div class="dlg-b">${body}</div>${foot ? `<div class="dlg-f">${foot}</div>` : ''}</div>`;
    const close = () => { ov.remove(); document.removeEventListener('keydown', onKey); };
    const onKey = (e) => { if (e.key === 'Escape') close(); };
    ov.addEventListener('click', (e) => { if (e.target === ov || e.target.closest('.x') || e.target.closest('[data-close]')) close(); });
    document.addEventListener('keydown', onKey);
    document.body.appendChild(ov);
    const first = ov.querySelector('input,select,textarea'); if (first) first.focus();
    if (onOpen) onOpen(ov, close);
    return { el: ov, close };
  };
  M.form = (root) => {
    const o = {};
    root.querySelectorAll('[name]').forEach((el) => {
      if (el.type === 'checkbox') o[el.name] = el.checked;
      else if (el.type === 'radio') { if (el.checked) o[el.name] = el.value; }
      else o[el.name] = el.value.trim();
    });
    return o;
  };
  M.copy = async (text) => {
    try { await navigator.clipboard.writeText(text); M.toast(L('انتسخ', 'Copied')); }
    catch { const t = document.createElement('textarea'); t.value = text; document.body.appendChild(t); t.select(); document.execCommand('copy'); t.remove(); M.toast(L('انتسخ', 'Copied')); }
  };
  M.ring = (v, size = 64) => {
    const r = size / 2 - 6, C = 2 * Math.PI * r, val = Math.max(0, Math.min(100, Math.round(v ?? 0)));
    const col = val >= 85 ? 'var(--ok)' : val >= 70 ? 'var(--warn)' : 'var(--bad)';
    const word = val >= 85 ? L('زين', 'Good') : val >= 70 ? L('انتباه', 'Watch') : L('خطر', 'Risk');
    return `<svg class="ring" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" role="img" aria-label="${val} ${word}"><circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="var(--hover)" stroke-width="7"/><circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="${col}" stroke-width="7" stroke-linecap="round" stroke-dasharray="${(C * val) / 100} ${C}" transform="rotate(-90 ${size / 2} ${size / 2})"/><text x="50%" y="52%" text-anchor="middle" dominant-baseline="middle" font-size="${size / 3.6}" fill="var(--fg)">${val}</text></svg><span class="pill ${val >= 85 ? 'ok' : val >= 70 ? 'warn' : 'bad'}">${word}</span>`;
  };
  M.empty = (t) => `<div class="empty">${t}</div>`;
  M.tabs = (key, items, cur) => `<div class="tabs" role="tablist">${items.map(([id, label]) => `<button data-act="tab" data-key="${key}" data-v="${id}" aria-pressed="${id === cur}">${label}</button>`).join('')}</div>`;
  M.tab = (key, def) => S.tab[key] || def;

  // ---------- navigation ----------
  M.nav = () => {
    const me = S.me; if (!me) return [];
    const store = [
      ['home', 'home', L('الرئيسية', 'Home')],
      ['cal', 'cal', L('التقويم', 'Calendar')],
      ['team', 'team', L('الفريق', 'Team')],
      ['ops', 'ops', L('العمليات', 'Operations')],
      ['mizan', 'mizan', L('ميزان', 'Mizan')],
      ['comp', 'comp', L('الامتثال والأوديت', 'Compliance')],
    ];
    if (me.role === 'tl') return [
      ['mizan', 'mizan', L('مهامي', 'My tasks')],
      ['ops', 'ops', L('العمليات', 'Operations')],
      ['cal', 'cal', L('التقويم', 'Calendar')],
      ['team', 'team', L('الفريق', 'Team')],
      ['punch', 'punch', L('بصمتي', 'My punches')],
      ['guide', 'guide', L('الدليل', 'Guide')],
    ];
    if (me.role === 'sup') return [...store, ['accounts', 'users', L('الحسابات', 'Accounts')], ['punch', 'punch', L('بصمتي', 'My punches')], ['guide', 'guide', L('الدليل', 'Guide')]];
    return [['hq', 'hq', L('لوحة المدير', 'HQ')], ...(S.store ? store : []), ['accounts', 'users', L('الحسابات', 'Accounts')], ['guide', 'guide', L('الدليل', 'Guide')]];
  };
  M.go = (page) => { if (location.hash !== '#' + page) location.hash = page; else M.render(); };

  M.storeName = (code) => {
    const s = (M.storesList || []).find((x) => x.code === code);
    return s ? s.name : (S.me && S.me.store === code ? S.me.store_name || code : code);
  };

  // ---------- shell ----------
  function shell() {
    const items = M.nav();
    const page = S.page;
    const mobileMax = 4;
    const links = items.map(([id, ic, label], i) => `<a href="#${id}" class="${i >= mobileMax && items.length > mobileMax + 1 ? 'extra' : ''}" ${id === page ? 'aria-current="page"' : ''}>${M.icon(ic)}<span>${label}</span></a>`).join('');
    const more = items.length > mobileMax + 1 ? `<a href="javascript:void 0" class="more" data-act="moreNav">${M.icon('more')}<span>${L('المزيد', 'More')}</span></a>` : '';
    const st = D.status;
    const liveCls = st === 'live' || st === 'synced' || st === 'local' ? 'on' : st === 'offline' || st === 'error' ? 'off' : '';
    const liveTxt = D.mode === 'demo' ? L('وضع التجربة', 'Demo mode') : st === 'offline' ? L('بدون نت', 'Offline') : st === 'error' ? L('غير متصل', 'Not synced') : st === 'live' ? L('مباشر', 'Live') : L('يتزامن…', 'Syncing…');
    const pending = D.queue && D.queue.length ? ` · ${D.queue.length}` : '';
    const ctx = S.me.role === 'mgr' && S.store && page !== 'hq' && page !== 'accounts' && page !== 'guide' ? `<small> · ${esc(M.storeName(S.store))}</small>` : S.me.role !== 'mgr' ? `<small> · ${esc(S.me.store_name || S.me.store || '')}</small>` : '';
    const cur = items.find((x) => x[0] === page);
    return `<div class="app">
      <nav class="rail" aria-label="${L('القائمة', 'Menu')}"><button class="logo-b" data-act="logo" aria-label="${L('أول صفحة', 'First page')}">${M.logo()}<b>${L('مرر', 'Merar')}</b></button><div class="nav">${links}${more}</div></nav>
      <div class="main">
        <header class="top"><button class="mlogo" data-act="logo" aria-label="${L('أول صفحة', 'First page')}">${M.logo()}</button>
          <div class="ttl">${esc(cur ? cur[2] : '')}${ctx}</div><div class="sp"></div>
          <button class="live ${liveCls}" data-act="feed" title="${L('سجل النشاط', 'Activity')}"><i></i><span>${liveTxt}${pending}</span>${D.unseen ? `<em>${D.unseen}</em>` : ''}</button>
          <button class="ib" data-act="userMenu" aria-label="${L('قائمة اسمك', 'Your menu')}">${M.icon('users')}</button>
        </header>
        <main class="page" id="page"></main>
      </div></div>
      <button class="fab" data-act="mamar">${M.icon('chat')}<span>${L('ممر', 'Mamar')}</span></button>`;
  }

  M.render = () => {
    document.documentElement.lang = S.lang;
    document.documentElement.dir = S.lang === 'en' ? 'ltr' : 'rtl';
    document.documentElement.dataset.theme = S.theme;
    const root = document.getElementById('root');
    if (!S.me) return M.loginScreen();
    const items = M.nav();
    let page = (location.hash || '').slice(1).split('/')[0];
    if (!items.some((x) => x[0] === page) && page !== 'mamar') page = items[0][0];
    if (['home', 'cal', 'team', 'ops', 'mizan', 'comp'].includes(page) && !S.store) page = items[0][0];
    S.page = page;
    const y = S.lastPage === page ? scrollY : 0;
    root.innerHTML = shell();
    const el = document.getElementById('page');
    try { el.innerHTML = M.pages[page] ? M.pages[page]() : ''; if (M.pages[page + '_after']) M.pages[page + '_after'](el); }
    catch (e) { console.error(e); el.innerHTML = M.empty(L('صار خطأ في عرض الصفحة', 'Something went wrong') + `<br><small class="ltr">${esc(e.message)}</small>`); }
    S.lastPage = page;
    if (y) scrollTo(0, y);
  };
  let rq;
  M.refresh = () => { if (rq) return; rq = requestAnimationFrame(() => { rq = null; if (!document.querySelector('.ov') && !(document.activeElement && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName) && document.getElementById('page')?.contains(document.activeElement))) M.render(); else M.pendingRender = true; }); };

  // ---------- login ----------
  const trialBox = () => D.trial ? `<div class="hint trial"><b>${L('نسخة تجريبية', 'Trial version')}</b> · ${L('اكتب اسم الستور وادخل مباشرة. البيانات وهمية.', 'Type a store name to open it. Made-up data.')}
      <div class="row" style="margin-top:8px"><input id="tstore" class="ltr" placeholder="QRA1" autocapitalize="characters" style="flex:1"><button type="button" class="btn pri sm" data-act="trialGo">${L('فتح', 'Open')}</button></div>
      <p class="err" id="terr" hidden></p></div>`
    : (window.MerarSeed ? `<div class="row" style="justify-content:center"><button type="button" class="btn ghost sm" data-act="trialOn">${L('جرّب النسخة التجريبية باسم الستور', 'Try the trial by store name')}</button></div>` : '');
  M.loginScreen = async () => {
    const root = document.getElementById('root');
    let setup = false;
    try { setup = await D.needsSetup(); } catch (e) { console.warn(e); }
    const demoHint = D.mode === 'demo' && !D.trial ? `<div class="hint"><b>${L('وضع التجربة', 'Demo mode')}</b> · ${L('البيانات وهمية وتنحفظ على هالجهاز بس.', 'Made-up data, saved on this device only.')}<br>
      ${L('مدير', 'Manager')}: <span class="ltr">9000 / 1234</span> · ${L('مشرف', 'Supervisor')}: <span class="ltr">100 / 1111</span> · ${L('قائد', 'Leader')}: <span class="ltr">101 / 1111</span></div>` : '';
    root.innerHTML = `<div class="login"><form class="box" id="lf" autocomplete="on">
      <div class="lg">${M.logo()}<div><b>${L('مرر', 'Merar')}</b><span class="muted small">${L('تشغيل الستورات في مكان واحد', 'Store operations in one place')}</span></div></div>
      ${setup ? `<h2>${L('إنشاء أول مدير', 'Create the first manager')}</h2><p class="muted small" style="margin:0">${L('القاعدة فاضية. أول حساب يكون المدير.', 'The database is empty. The first account is the manager.')}</p>
        <label class="f">${L('الاسم', 'Name')}<input name="name" required></label>` : ''}
      <label class="f">${L('رقم الموظف', 'Employee number')}<input name="emp" inputmode="numeric" autocomplete="username" required></label>
      <label class="f">${L('الرمز السري', 'Code')}<input name="code" type="password" inputmode="numeric" autocomplete="current-password" minlength="4" required></label>
      <p class="err" id="lerr" hidden></p>
      <button class="btn pri" style="padding:11px">${setup ? L('إنشاء ودخول', 'Create & sign in') : L('دخول', 'Sign in')}</button>
      ${demoHint}
      ${trialBox()}
      <div class="row" style="justify-content:space-between"><button type="button" class="btn ghost sm" data-act="lang">${S.lang === 'en' ? 'العربية' : 'English'}</button><span class="muted small">v1.0.0</span></div>
    </form></div>`;
    root.querySelector('#lf').addEventListener('submit', async (e) => {
      e.preventDefault();
      const f = M.form(e.target); const err = root.querySelector('#lerr'); err.hidden = true;
      const b = e.target.querySelector('button.pri'); b.disabled = true;
      try {
        S.me = setup ? await D.bootstrap(f.emp, f.name, f.code) : await D.login(f.emp, f.code);
        M.afterLogin();
      } catch (ex) { err.textContent = errText(ex); err.hidden = false; }
      finally { b.disabled = false; }
    });
  };
  M.afterLogin = async () => {
    const me = S.me;
    if (me.role !== 'mgr') S.store = me.store;
    else if (S.store) { /* keep last opened store */ }
    try { M.storesList = await D.stores(); } catch { M.storesList = []; }
    if (me.role === 'mgr' && S.store && !M.storesList.some((s) => s.code === S.store)) S.store = null;
    localStorage.setItem('merar.store', S.store || '');
    location.hash = M.nav()[0][0];
    M.render();
  };

  // ---------- actions (event delegation) ----------
  const A = M.act;
  A.tab = (el) => { S.tab[el.dataset.key] = el.dataset.v; M.render(); };
  A.lang = () => { S.lang = S.lang === 'en' ? 'ar' : 'en'; localStorage.setItem('merar.lang', S.lang); S.me ? M.render() : M.loginScreen(); };
  A.logo = () => { location.hash = M.nav()[0]?.[0] || ''; M.render(); scrollTo(0, 0); };
  A.moreNav = (el) => {
    const items = M.nav().slice(4);
    M.popMenu(el, items.map(([id, ic, label]) => `<a href="#${id}">${M.icon(ic)}${label}</a>`).join(''));
  };
  M.popMenu = (anchor, html) => {
    document.querySelectorAll('.menu').forEach((m) => m.remove());
    const m = document.createElement('div'); m.className = 'menu'; m.innerHTML = html;
    document.body.appendChild(m);
    const r = anchor.getBoundingClientRect();
    const top = r.bottom + 6 + m.offsetHeight > innerHeight ? r.top - m.offsetHeight - 6 : r.bottom + 6;
    m.style.top = Math.max(8, top) + 'px';
    const left = Math.min(Math.max(8, r.left + r.width / 2 - m.offsetWidth / 2), innerWidth - m.offsetWidth - 8);
    m.style.left = left + 'px';
    setTimeout(() => document.addEventListener('click', function h(e) { if (!m.contains(e.target) || e.target.closest('a,button')) { setTimeout(() => m.remove(), 0); document.removeEventListener('click', h); } }), 0);
    return m;
  };
  A.userMenu = (el) => {
    const me = S.me;
    M.popMenu(el, `<div class="who"><b>${bdi(me.name)}</b><small>${M.roleName(me.role)}${me.store ? ' · ' + esc(me.store_name || me.store) : ''}${me.shift ? ' · ' + M.shiftName(me.shift) : ''}</small></div>
      ${me.role !== 'mgr' ? `<button data-act="myStore">${M.icon('store')}${L('ستوري ومشرفي', 'My store & supervisor')}</button>` : ''}
      <button data-act="changeCode">${M.icon('key')}${L('تغيير رمزي', 'Change my code')}</button>
      <button data-act="lang">${M.icon('lang')}${S.lang === 'en' ? 'العربية' : 'English'}</button>
      <button data-act="theme">${M.icon(S.theme === 'dark' ? 'sun' : 'moon')}${S.theme === 'dark' ? L('الوضع الفاتح', 'Light mode') : L('الوضع الداكن', 'Dark mode')}</button>
      <a href="#guide">${M.icon('guide')}${L('الدليل', 'Guide')}</a>
      ${D.mode === 'cloud' && ((S.mgrMe || me).role === 'mgr') ? `<button data-act="linkKey">${M.icon('key')}${L('الرابط الخاص للفروع', 'Private branch link')}</button>` : ''}
      ${D.trial ? `<div class="who"><small>${L('بدّل الشاشة (تجربة)', 'Switch screen (trial)')}</small></div>
        <button data-act="trialRole" data-role="mgr">${M.icon('users')}${L('مدير', 'Manager')}${me.role === 'mgr' ? ' ✓' : ''}</button>
        <button data-act="trialRole" data-role="sup">${M.icon('store')}${L('مشرف', 'Supervisor')}${me.role === 'sup' ? ' ✓' : ''}</button>
        <button data-act="trialRole" data-role="tl">${M.icon('users')}${L('قائد فريق', 'Team leader')}${me.role === 'tl' ? ' ✓' : ''}</button>
        <button data-act="trialOff">${M.icon('out')}${L('خروج من التجربة', 'Leave trial')}</button>` : ''}
      ${D.mode === 'demo' ? `<button data-act="resetDemo">${M.icon('x')}${L('إعادة بيانات التجربة', 'Reset demo data')}</button>` : ''}
      <button data-act="logout">${M.icon('out')}${L('تسجيل الخروج', 'Sign out')}</button>`);
  };
  A.trialOn = () => { localStorage.setItem('merar.trial', '1'); location.reload(); };
  A.trialOff = () => { localStorage.removeItem('merar.trial'); history.replaceState(null, '', location.pathname); location.reload(); };
  A.trialGo = () => {
    const v = (document.getElementById('tstore').value || '').trim().toUpperCase(), err = document.getElementById('terr');
    if (!window.MerarSeed.TRIAL.includes(v)) { err.textContent = L('ما لقيت هالستور. جرب: ', 'Unknown store. Try: ') + window.MerarSeed.TRIAL.join(' · '); err.hidden = false; return; }
    S.store = v; S.me = D.trialAs(v, 'sup'); M.afterLogin();
  };
  A.trialRole = (el) => {
    const role = el.dataset.role, store = S.store || (S.me && S.me.store) || window.MerarSeed.TRIAL[0];
    S.me = D.trialAs(store, role); S.store = role === 'mgr' ? S.store : store; location.hash = ''; M.afterLogin();
  };
  A.trialStore = (el) => { S.store = el.dataset.st; S.me = D.trialAs(S.store, S.me.role === 'mgr' ? 'sup' : S.me.role); M.afterLogin(); };
  A.theme = () => { S.theme = S.theme === 'dark' ? 'light' : 'dark'; localStorage.setItem('merar.theme', S.theme); M.render(); };
  A.logout = async () => { await D.logout(); S.me = null; S.store = null; localStorage.removeItem('merar.store'); history.replaceState(null, '', location.pathname + location.search); M.render(); };
  A.resetDemo = () => { D.resetDemo(); location.reload(); };
  A.myStore = async () => {
    const ppl = await D.people().catch(() => []);
    const sups = ppl.filter((p) => p.role === 'sup').map((p) => bdi(p.name)).join('، ') || '—';
    M.dialog({ title: L('ستوري ومشرفي', 'My store & supervisor'), body: `<div class="it"><div class="b"><b>${esc(S.me.store_name || S.me.store)}</b><small>${L('المشرف', 'Supervisor')}: ${sups}</small></div></div>` });
  };
  A.changeCode = () => {
    M.dialog({
      title: L('تغيير رمزي', 'Change my code'),
      body: `<label class="f">${L('الرمز الحالي', 'Current code')}<input type="password" name="o" inputmode="numeric"></label><label class="f">${L('الرمز الجديد (4 خانات أو أكثر)', 'New code (4+ digits)')}<input type="password" name="n" inputmode="numeric"></label><p class="err" hidden></p>`,
      foot: `<button class="btn" data-close>${L('إلغاء', 'Cancel')}</button><button class="btn pri" id="cc">${L('حفظ', 'Save')}</button>`,
      onOpen: (ov, close) => ov.querySelector('#cc').onclick = async () => {
        const f = M.form(ov); const er = ov.querySelector('.err');
        try { await D.changeCode(f.o, f.n); close(); M.toast(L('تغير الرمز', 'Code changed')); } catch (e) { er.textContent = errText(e); er.hidden = false; }
      },
    });
  };
  A.feed = () => {
    D.unseen = 0;
    const items = (D.feed || []).filter((f) => S.me.role === 'mgr' || f.store === S.store);
    M.dialog({ title: L('سجل النشاط', 'Activity'), body: items.length ? `<div class="feed">${items.map((f) => `<div><b>${bdi(f.by || '')}</b> ${esc(f.text)} <small>· ${esc(M.storeName(f.store))} · ${M.ago(f.at)}</small></div>`).join('')}</div>` : M.empty(L('ما فيه نشاط جديد', 'No new activity')) });
    M.render();
  };

  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-act]');
    if (!el) return;
    const fn = A[el.dataset.act];
    if (fn) { e.preventDefault(); fn(el, e); }
  });
  document.addEventListener('change', (e) => {
    const el = e.target.closest('[data-chg]');
    if (el && A[el.dataset.chg]) A[el.dataset.chg](el, e);
  });
  document.addEventListener('focusout', () => { if (M.pendingRender) setTimeout(() => { if (!document.querySelector('.ov') && !(document.activeElement && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName))) { M.pendingRender = false; M.render(); } }, 50); });
  // tooltip for charts
  let tip;
  const showTip = (e) => {
    const t = e.target.closest('[data-tip]');
    if (!t) { if (tip) tip.hidden = true; return; }
    if (!tip) { tip = document.createElement('div'); tip.className = 'tip'; document.body.appendChild(tip); }
    tip.textContent = t.dataset.tip; tip.hidden = false;
    const r = t.getBoundingClientRect();
    tip.style.top = Math.max(4, r.top - tip.offsetHeight - 6) + 'px';
    tip.style.left = Math.min(innerWidth - tip.offsetWidth - 4, Math.max(4, r.left + r.width / 2 - tip.offsetWidth / 2)) + 'px';
  };
  document.addEventListener('mouseover', showTip);
  document.addEventListener('touchstart', showTip, { passive: true });

  addEventListener('hashchange', () => M.render());
  D.on((info) => {
    if (info.signedOut) { S.me = null; M.toast(L('انتهت الجلسة، سجّل دخول مرة ثانية', 'Session ended, please sign in again'), true); M.render(); return; }
    if (info.error === 'denied') M.toast(L('تعديل ما انحفظ: ما عندك صلاحية', 'An edit was refused: no permission'), true);
    if (D.storeCache && D.storeCache.length) M.storesList = D.storeCache;
    if (S.me) M.refresh();
  });

  M.start = async () => {
    document.documentElement.dataset.theme = S.theme;
    S.me = await D.init();
    if (S.me) await M.afterLogin(); else M.render();
    if ('serviceWorker' in navigator && location.protocol.startsWith('http') && !window.MERAR_NO_SW) navigator.serviceWorker.register('sw.js').catch(() => {});
  };
})();
