/* مرر · refresh layer: command palette, animated menus, page transitions. Pure UI, touches no data. */
(function () {
  const M = window.Merar, S = M.S || M.state, L = M.L, esc = M.esc;
  if (!M || !M.nav) return;
  const A = M.act;
  const st = () => M.S || M.state;

  // page enter animation only when the person navigates (not on live refresh)
  let enterT;
  addEventListener('hashchange', () => {
    document.body.dataset.enter = '1'; clearTimeout(enterT);
    enterT = setTimeout(() => delete document.body.dataset.enter, 800);
  });

  // menus: open with a soft scale-in, bottom sheet + backdrop on phones
  const pop = M.popMenu;
  M.popMenu = (anchor, html) => {
    const m = pop(anchor, html);
    if (!m) return m;
    if (innerWidth <= 760) {
      const b = document.createElement('div'); b.className = 'menu-bd';
      document.body.insertBefore(b, m);
      b.addEventListener('click', () => { m.remove(); b.remove(); });
      new MutationObserver(() => { if (!document.body.contains(m)) { b.remove(); } }).observe(document.body, { childList: true });
    }
    m.classList.add('in');
    return m;
  };

  // command palette (Ctrl+K or the search button)
  function items() {
    const nav = M.nav().map(([id, ic, label]) => ({ ic, label, run: () => { location.hash = id; } }));
    const acts = [
      { ic: 'moon', label: L('تبديل الوضع الداكن/الفاتح', 'Toggle dark mode'), run: () => A.theme() },
      { ic: 'lang', label: L('English / العربية', 'العربية / English'), run: () => A.lang() },
      { ic: 'key', label: L('تغيير رمزي', 'Change my code'), run: () => A.changeCode() },
      { ic: 'out', label: L('تسجيل الخروج', 'Sign out'), run: () => A.logout() },
    ];
    return [...nav, ...acts];
  }
  M.palette = () => {
    if (!st().me || document.querySelector('.pal')) return;
    const all = items();
    const ov = document.createElement('div'); ov.className = 'ov pal-ov';
    ov.innerHTML = `<div class="pal" role="dialog" aria-modal="true"><input class="pal-in" placeholder="${L('وين تبي تروح؟ اكتب…', 'Where to? Type…')}" aria-label="${L('بحث', 'Search')}"><div class="pal-l"></div><div class="pal-f"><span>↑↓</span> ${L('تنقل', 'move')} · <span>Enter</span> ${L('فتح', 'open')} · <span>Esc</span> ${L('إغلاق', 'close')}</div></div>`;
    document.body.appendChild(ov);
    const inp = ov.querySelector('.pal-in'), list = ov.querySelector('.pal-l');
    let cur = 0, shown = all;
    const draw = () => {
      list.innerHTML = shown.length ? shown.map((x, i) => `<button class="pal-i" data-i="${i}" aria-selected="${i === cur}">${M.icon(x.ic)}<span>${esc(x.label)}</span></button>`).join('') : `<div class="empty">${L('ما لقيت شي', 'Nothing found')}</div>`;
      const sel = list.querySelector('[aria-selected=true]'); if (sel) sel.scrollIntoView({ block: 'nearest' });
    };
    const close = () => { ov.remove(); document.removeEventListener('keydown', key, true); };
    const go = (i) => { const x = shown[i]; if (!x) return; close(); x.run(); };
    const key = (e) => {
      if (e.key === 'Escape') { e.preventDefault(); close(); }
      else if (e.key === 'ArrowDown') { e.preventDefault(); cur = Math.min(cur + 1, shown.length - 1); draw(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); cur = Math.max(cur - 1, 0); draw(); }
      else if (e.key === 'Enter') { e.preventDefault(); go(cur); }
    };
    document.addEventListener('keydown', key, true);
    inp.addEventListener('input', () => { const q = inp.value.trim().toLowerCase(); shown = q ? all.filter((x) => x.label.toLowerCase().includes(q)) : all; cur = 0; draw(); });
    ov.addEventListener('click', (e) => { if (e.target === ov) close(); const b = e.target.closest('.pal-i'); if (b) go(+b.dataset.i); });
    draw(); inp.focus();
  };
  addEventListener('keydown', (e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); M.palette(); } });
  if (M.icon) { /* ensure a search glyph exists */ }

  // inject the search button into the top bar after every render
  const root = document.getElementById('root');
  const inject = () => {
    const top = root && root.querySelector('.top');
    if (!top || top.querySelector('.ib-search')) return;
    const b = document.createElement('button');
    b.className = 'ib ib-search'; b.type = 'button'; b.title = L('بحث سريع (Ctrl+K)', 'Quick search (Ctrl+K)'); b.setAttribute('aria-label', b.title);
    b.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>';
    b.addEventListener('click', () => M.palette());
    const sp = top.querySelector('.sp');
    if (sp) sp.after(b); else top.prepend(b);
  };
  // role + store switcher: always in the trial; for the real manager it is a view-only "view as"
  // (what the database allows is still decided by the real account, never by this switch)
  const afterLogin = M.afterLogin;
  M.afterLogin = async (...a) => {
    const r = await afterLogin(...a);
    const me = st().me;
    if (!M.D.trial && !st().viewing) st().mgrMe = me && me.role === 'mgr' ? { ...me } : null;
    return r;
  };
  const logout = M.act.logout;
  M.act.logout = async (...a) => { st().viewing = false; st().mgrMe = null; return logout(...a); };
  M.act.viewRole = (el) => {
    const S2 = st(), base = S2.mgrMe; if (!base) return;
    const role = el.dataset.role, store = S2.store || ((M.storesList || [])[0] || {}).code || null;
    if (role === 'mgr') { S2.me = { ...base }; S2.viewing = false; }
    else if (store) { S2.me = { ...base, role, store, store_name: store, shift: role === 'tl' ? (S2.viewShift || 'Early') : null }; S2.viewing = true; S2.store = store; }
    location.hash = ''; M.render();
  };
  const trialBar = () => {
    const D = M.D, S2 = st(); if (!S2.me) return;
    const real = !D.trial && S2.mgrMe;
    if (!D.trial && !real) return;
    const pg = document.getElementById('page'); if (!pg || document.querySelector('.tbar')) return;
    const me = S2.me;
    const stores = D.trial ? ((window.MerarSeed && window.MerarSeed.TRIAL) || []) : (M.storesList || []).map((x) => x.code);
    if (!stores.length) return;
    const cur = S2.store || me.store || stores[0];
    const act = D.trial ? 'trialRole' : 'viewRole';
    const r = [['mgr', L('مدير', 'Manager')], ['sup', L('مشرف', 'Supervisor')], ['tl', L('قائد فريق', 'Team leader')]];
    const bar = document.createElement('div'); bar.className = 'tbar';
    bar.innerHTML = `<span class="tb-l">${D.trial ? L('تجربة', 'Trial') : L('عرض كـ', 'View as')}</span><div class="tb-r">${r.map(([k, n]) => `<button class="${me.role === k ? 'on' : ''}" data-act="${act}" data-role="${k}">${n}</button>`).join('')}</div>
      <select class="tb-s ltr" aria-label="${L('الستور', 'Store')}">${stores.map((c) => `<option ${c === cur ? 'selected' : ''}>${c}</option>`).join('')}</select>`;
    bar.querySelector('select').addEventListener('change', (e) => {
      const v = e.target.value; S2.store = v;
      if (D.trial) { if (me.role === 'mgr') M.render(); else { D.trialAs(v, me.role); M.afterLogin(); } }
      else if (me.role === 'mgr') M.render(); else { S2.me = { ...S2.mgrMe, role: me.role, store: v, store_name: v, shift: me.shift }; M.render(); }
    });
    pg.parentNode.insertBefore(bar, pg);
  };
  if (root) { new MutationObserver(trialBar).observe(root, { childList: true, subtree: true }); }
  if (root) { new MutationObserver(inject).observe(root, { childList: true, subtree: true }); inject(); }
})();
