/* مرر · branch entry. A device that opened the private link only types its branch name and goes straight into that branch. */
(function () {
  'use strict';
  const M = window.Merar; if (!M || !M.loginScreen) return;
  const D = M.D, L = M.L, esc = M.esc, A = M.act;
  const KEY = 'merar.branch';
  const orig = M.loginScreen;

  function screen(err) {
    const root = document.getElementById('root');
    root.innerHTML = `<div class="login"><form class="box" id="bf" autocomplete="off">
      <div class="lg">${M.logo()}<div><b>${L('مرر', 'Merar')}</b><span class="muted small">${L('اكتب اسم فرعك وادخل', 'Type your branch name')}</span></div></div>
      <label class="f">${L('اسم الفرع', 'Branch name')}<input name="store" class="ltr" placeholder="QRB6" autocapitalize="characters" autocomplete="off" required></label>
      <p class="err" ${err ? '' : 'hidden'}>${esc(err || '')}</p>
      <button class="btn pri" style="padding:11px">${L('دخول', 'Open')}</button>
      <div class="row" style="justify-content:space-between"><button type="button" class="btn ghost sm" data-act="lang">${M.S.lang === 'en' ? 'العربية' : 'English'}</button><button type="button" class="btn ghost sm" id="mgrlink">${L('دخول المدير', 'Manager sign-in')}</button></div>
    </form></div>`;
    const inp = root.querySelector('input'); inp.focus();
    root.querySelector('#mgrlink').addEventListener('click', () => orig());
    root.querySelector('#bf').addEventListener('submit', async (e) => {
      e.preventDefault();
      const b = e.target.querySelector('button.pri'); b.disabled = true;
      try {
        M.S.me = await D.keyLogin(inp.value);
        localStorage.setItem(KEY, M.S.me.store);
        M.afterLogin();
      } catch (x) {
        const m = String(x.message);
        if (/bad_key/.test(m)) return orig();
        screen(/no_store/.test(m) ? L('ما لقيت هالفرع. تأكد من الاسم.', 'Branch not found. Check the name.') : L('تعذر الاتصال، جرب مرة ثانية.', 'Could not connect, try again.'));
      }
    });
  }

  // device with the private link and no open branch: one field only
  M.loginScreen = async (...a) => {
    if (D.mode === 'cloud' && D.hasKey && D.hasKey() && !/[?&]admin\b/.test(location.search)) return screen();
    return orig(...a);
  };
  const lang = A.lang; A.lang = () => { lang(); if (!M.S.me && document.getElementById('bf')) screen(); };
  // a branch device never sees the accounts page (the database refuses account changes as well)
  const nav = M.nav; M.nav = (...a) => { const r = nav(...a); return M.S.me && /^LINK-/.test(M.S.me.emp_id || '') ? r.filter((x) => x[0] !== 'accounts') : r; };
  // signing out of a branch lets the next branch use the same device
  const logout = A.logout; A.logout = async (...a) => { localStorage.removeItem(KEY); return logout(...a); };

  // the real manager creates or replaces the private link
  A.linkKey = async () => {
    if (!confirm(L('ينشأ رابط خاص جديد، وأي رابط قديم يتوقف فوراً. تكمل؟', 'This creates a new private link and stops any older one right away. Continue?'))) return;
    try {
      const k = await D.newKey(), url = location.origin + location.pathname + '#k=' + k;
      M.dialog({ title: L('الرابط الخاص للفروع', 'Private branch link'), body: `<p class="small muted">${L('أي أحد يفتح هالرابط يكتب اسم فرعه ويدخل على فرعه بس، بدون حسابات ولا إعدادات. شاركه مع الفروع اللي تثق فيها. لو تسرب أنشئ رابط جديد وتوقف القديم فوراً.', 'Anyone who opens this link types a branch name and enters that branch only, with no accounts or settings. Share it with branches you trust. If it leaks, create a new one and the old one stops at once.')}</p><textarea readonly class="ltr" rows="3" style="width:100%" onfocus="this.select()">${esc(url)}</textarea>`, foot: `<button class="btn pri" data-copy>${L('نسخ الرابط', 'Copy link')}</button>`, onOpen: (ov) => { ov.querySelector('[data-copy]').addEventListener('click', () => { navigator.clipboard && navigator.clipboard.writeText(url); M.toast(L('اننسخ', 'Copied')); }); } });
    } catch (e) { M.toast(String(e.message), true); }
  };
})();
