/* مرر · quick tour: explains each menu item for the signed-in role, with a Skip button. Shown once per device, reopened from the Guide page. */
(function () {
  'use strict';
  const M = window.Merar; if (!M) return;
  const L = M.L, S = M.S, A = M.act;
  const TEXT = () => ({
    home: [L('الرئيسية', 'Home'), L('أرقام اليوم، «المطلوب الحين»، ومين غايب ومين أوف بالأسماء.', 'Today’s numbers, what needs attention, and who is absent or off by name.')],
    cal: [L('التقويم', 'Calendar'), L('أحداث الشهر والزيارات والمناسبات.', 'Events, visits and occasions for the month.')],
    team: [L('الفريق', 'Team'), L('جدول الأسبوع والتحضير السريع: الكل حاضر، غيّر بس اللي يختلف.', 'Weekly schedule and quick attendance: everyone is present, change only the exceptions.')],
    ops: [L('العمليات', 'Operations'), L('تسليم الوردية (يعبّيه ويرسله قائد الفريق، والمدير والمشرف يتابعونه)، تسجيل الحرارة، وتسجيل المشاكل.', 'Shift handover (filled and sent by the team leader, followed by managers and supervisors), temperature readings and incidents.')],
    mizan: [L('ميزان', 'Mizan'), L('مهام الأسبوع: توزيع الأحد، إقفال بدليل، تقرير الخميس، تقييم السبت.', 'Weekly tasks: Sunday plan, close with evidence, Thursday report, Saturday rating.')],
    comp: [L('الامتثال والأوديت', 'Compliance'), L('التصاريح ومكافحة الحشرات والقولدن أوديت.', 'Permits, pest control and the golden audit.')],
    punch: [L('بصمتي', 'My punches'), L('بصماتك وتأخيرك والأوفر تايم مقابل السقف.', 'Your punches, late arrivals and overtime against the cap.')],
    accounts: [L('الحسابات', 'Accounts'), L('إضافة القادة وإعطاء الرموز وإيقاف الحسابات.', 'Add leaders, issue codes and suspend accounts.')],
    hq: [L('لوحة المدير', 'HQ'), L('صحة كل ستور وحضوره ومقارنة بينها.', 'Every store’s health and attendance, side by side.')],
    guide: [L('الدليل', 'Guide'), L('شرح كل قائمة بالتفصيل، وتقدر تعيد هالجولة من هناك.', 'Each menu in detail, and you can replay this tour from there.')],
  });
  const key = () => 'merar.tour.' + (S.me ? S.me.role : '');
  function start() {
    if (document.getElementById('tourOv')) return;
    const T = TEXT();
    const steps = M.nav().map((x) => T[x[0]] && [x[0], ...T[x[0]]]).filter(Boolean);
    if (!steps.length) return;
    let i = 0;
    const ov = document.createElement('div'); ov.id = 'tourOv';
    ov.style.cssText = 'position:fixed;inset:0;z-index:9999;background:rgba(8,20,13,.55);display:flex;align-items:center;justify-content:center;padding:16px';
    document.body.appendChild(ov);
    const done = () => { try { localStorage.setItem(key(), '1'); } catch (e) {} ov.remove(); };
    const draw = () => {
      const [id, t, d] = steps[i];
      ov.innerHTML = `<div role="dialog" aria-modal="true" style="background:var(--surface);color:var(--fg);border-radius:18px;max-width:380px;width:100%;padding:22px;box-shadow:var(--shadow)">
        <small class="muted" dir="ltr">${i + 1} / ${steps.length}</small>
        <h2 style="margin:6px 0 8px">${t}</h2><p style="margin:0 0 18px;line-height:1.7">${d}</p>
        <div class="row" style="justify-content:space-between;gap:8px"><button class="btn" id="tkSkip">${L('تخطي', 'Skip')}</button>
        <span class="row" style="gap:8px">${i ? `<button class="btn" id="tkBack">${L('السابق', 'Back')}</button>` : ''}<button class="btn pri" id="tkNext">${i === steps.length - 1 ? L('تمام', 'Done') : L('التالي', 'Next')}</button></span></div></div>`;
      ov.querySelector('#tkSkip').onclick = done;
      ov.querySelector('#tkNext').onclick = () => { if (i === steps.length - 1) done(); else { i++; draw(); } };
      const b = ov.querySelector('#tkBack'); if (b) b.onclick = () => { i--; draw(); };
    };
    draw();
  }
  A.tour = start;
  const render = M.render;
  M.render = function () {
    const r = render.apply(this, arguments);
    try { if (!navigator.webdriver && S.me && !localStorage.getItem(key()) && !document.querySelector('.login') && !window.__tourOn) { window.__tourOn = true; setTimeout(() => { window.__tourOn = false; if (!localStorage.getItem(key()) && S.me) start(); }, 600); } } catch (e) {}
    return r;
  };
  const guide = M.pages && M.pages.guide;
  if (guide) M.pages.guide = function () { return `<div class="row" style="margin-bottom:10px"><button class="btn sm" data-act="tour">${L('جولة تعريفية بالقوائم', 'Take the menu tour')}</button></div>` + guide.apply(this, arguments); };
})();
