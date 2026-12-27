/* مرر · data layer: local copy + Supabase sync, or demo mode (device only) */
(function () {
  'use strict';
  // Some embedded viewers block storage: fall back to memory so the app still runs
  try { window.localStorage.getItem('merar.probe'); } catch {
    const m = new Map();
    const shim = { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) };
    try { Object.defineProperty(window, 'localStorage', { value: shim, configurable: true }); } catch {}
  }
  const LS = window.localStorage;
  const jget = (k, d) => { try { const v = LS.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } };
  const jset = (k, v) => { try { LS.setItem(k, JSON.stringify(v)); } catch (e) { console.warn('storage full', e); } };

  // Deep merge; null removes the key (same rule as merar_merge in SQL)
  function merge(a, b) {
    if (!a || typeof a !== 'object' || Array.isArray(a) || !b || typeof b !== 'object' || Array.isArray(b)) return clone(b);
    const r = { ...a };
    for (const [k, v] of Object.entries(b)) {
      if (v === null) delete r[k];
      else if (v && typeof v === 'object' && !Array.isArray(v) && r[k] && typeof r[k] === 'object' && !Array.isArray(r[k])) r[k] = merge(r[k], v);
      else r[k] = clone(v);
    }
    return r;
  }
  const clone = (v) => (v === undefined ? v : JSON.parse(JSON.stringify(v)));
  const key = (s, k, i) => `${s}|${k}|${i}`;

  const TL_KINDS = ['mzw', 'mzt', 'zone', 'move', 'cert', 'handover', 'temp', 'incident', 'task', 'request', 'sched'];
  function canRead(me, st, k, i) {
    if (!me) return false;
    if (me.role === 'mgr') return true;
    if (st !== me.store && st !== '*') return false;
    if (me.role === 'tl' && (k === 'mzw' || k === 'mzt')) return String(i).split('~')[1] === me.shift;
    return true;
  }
  function canWrite(me, st, k, i) {
    if (!me) return false;
    if (me.role === 'mgr') return true;
    if (st !== me.store) return false;
    if (me.role === 'sup') return true;
    if (!TL_KINDS.includes(k)) return false;
    if (k === 'mzw' || k === 'mzt') return String(i).split('~')[1] === me.shift;
    return true;
  }

  // ---------------- common local cache ----------------
  class Base {
    constructor(ns) {
      this.ns = ns;
      this.docs = jget(ns + '.docs', {});
      this.listeners = new Set();
      this.feed = jget(ns + '.feed', []);
      this.unseen = 0;
    }
    save() { jset(this.ns + '.docs', this.docs); jset(this.ns + '.feed', this.feed.slice(0, 80)); }
    on(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); }
    emit(info) { this.listeners.forEach((f) => { try { f(info || {}); } catch (e) { console.error(e); } }); }
    can(st, k, i) { return canWrite(this.me, st, k, i); }
    get(store, kind, id) {
      const d = this.docs[key(store, kind, id)];
      return d && !d.deleted ? d.data : null;
    }
    meta(store, kind, id) { return this.docs[key(store, kind, id)] || null; }
    list(store, kind) {
      const out = [];
      const pre = `${store}|${kind}|`;
      for (const [k, d] of Object.entries(this.docs)) {
        if (k.startsWith(pre) && !d.deleted) out.push({ id: k.slice(pre.length), ...d.data, _at: d.updated_at, _by: d.updated_by });
      }
      return out;
    }
    listAll(kind) {
      const out = [];
      for (const [k, d] of Object.entries(this.docs)) {
        const [s, kk, ...rest] = k.split('|');
        if (kk === kind && !d.deleted) out.push({ store: s, id: rest.join('|'), ...d.data, _at: d.updated_at, _by: d.updated_by });
      }
      return out;
    }
    applyLocal(store, kind, id, patch, deleted) {
      const k = key(store, kind, id);
      const cur = this.docs[k] || { data: {}, deleted: false };
      this.docs[k] = {
        data: merge(cur.data || {}, patch || {}),
        deleted: deleted == null ? cur.deleted : deleted,
        updated_at: new Date().toISOString(),
        updated_by: this.me ? this.me.emp_id : null,
        by_name: this.me ? this.me.name : null,
      };
    }
    log(entry) {
      this.feed.unshift({ at: new Date().toISOString(), ...entry });
      this.feed = this.feed.slice(0, 80);
    }
  }

  // ---------------- Demo backend (device only) ----------------
  const TRIAL = LS.getItem('merar.trial') === '1' || /[?&]trial=1/.test(location.search);
  if (TRIAL) LS.setItem('merar.trial', '1');
  class Demo extends Base {
    constructor() {
      const K = TRIAL ? 'merar.trial' : 'merar.demo';
      super(K);
      this.K = K; this.trial = TRIAL;
      this.mode = 'demo';
      this.db = jget(K + '.db', null);
      if (!this.db) { this.db = window.MerarSeed ? (TRIAL ? window.MerarSeed.trialAccounts() : window.MerarSeed.accounts()) : { stores: [], members: [] }; jset(K + '.db', this.db); }
      if (!Object.keys(this.docs).length && window.MerarSeed) { this.docs = window.MerarSeed.docs(this.db); this.save(); }
      const sess = jget(this.K + '.session', null);
      this.me = sess ? this.meFor(sess) : null;
      this.status = 'local';
    }
    saveDb() { jset(this.K + '.db', this.db); }
    meFor(emp) {
      const m = this.db.members.find((x) => x.emp_id === emp && x.active);
      if (!m) return null;
      const s = this.db.stores.find((x) => x.code === m.store);
      return { emp_id: m.emp_id, name: m.name, role: m.role, store: m.store, shift: m.shift, store_name: s ? s.name : null };
    }
    async init() { return this.me; }
    async needsSetup() { return !this.db.members.some((m) => m.role === 'mgr'); }
    async bootstrap(emp, name, code) {
      if (code.length < 4) throw new Error('weak_code');
      this.db.members.push({ emp_id: emp, name, role: 'mgr', store: null, shift: null, active: true, code, fails: 0 });
      this.saveDb();
      return this.login(emp, code);
    }
    async login(emp, code) {
      const m = this.db.members.find((x) => x.emp_id === String(emp).trim());
      if (!m) throw new Error('bad_login');
      if (!m.active) throw new Error('inactive');
      if (m.locked_until && m.locked_until > Date.now()) throw new Error('locked');
      if (m.code !== code) {
        m.fails = (m.fails || 0) + 1;
        if (m.fails >= 5) { m.locked_until = Date.now() + 15 * 60e3; m.fails = 0; this.saveDb(); throw new Error('locked'); }
        this.saveDb(); throw new Error('bad_login');
      }
      m.fails = 0; m.locked_until = null; m.last_seen = new Date().toISOString(); this.saveDb();
      jset(this.K + '.session', m.emp_id);
      this.me = this.meFor(m.emp_id);
      return this.me;
    }
    async logout() { LS.removeItem(this.K + '.session'); this.me = null; }
    async put(store, kind, id, patch, opts = {}) {
      if (!canWrite(this.me, store, kind, id)) throw new Error('denied');
      this.applyLocal(store, kind, id, patch, opts.deleted);
      if (opts.log) this.log({ store, by: this.me.name, role: this.me.role, text: opts.log });
      this.save(); this.emit({ local: true });
    }
    visible(st, k, i) { return canRead(this.me, st, k, i); }
    list(store, kind) { return super.list(store, kind).filter((d) => this.visible(store, kind, d.id)); }
    async stores() {
      if (!this.me) return [];
      return this.db.stores.filter((s) => this.me.role === 'mgr' || s.code === this.me.store);
    }
    async addStore(code, name, city) {
      if (this.me.role !== 'mgr') throw new Error('denied');
      if (this.db.stores.some((s) => s.code === code)) throw new Error('exists');
      this.db.stores.push({ code, name, city: city || 'Riyadh', active: true }); this.saveDb(); this.emit({});
    }
    async members() {
      const me = this.me; if (!me) return [];
      return this.db.members.filter((m) => me.role === 'mgr' || (me.role === 'sup' && m.store === me.store) || m.emp_id === me.emp_id)
        .map(({ code, fails, locked_until, ...m }) => m);
    }
    async people() {
      const me = this.me; if (!me) return [];
      return this.db.members.filter((m) => m.active && (me.role === 'mgr' || m.store === me.store)).map((m) => ({ name: m.name, role: m.role, shift: m.shift, store: m.store }));
    }
    async directory() {
      if (!this.me || this.me.role === 'tl') return [];
      return this.db.stores.filter((s) => s.active).map((s) => ({
        store_name: s.name, city: s.city,
        supervisor: this.db.members.filter((m) => m.store === s.code && m.role === 'sup' && m.active).map((m) => m.name).join('، ') || null,
      }));
    }
    manages(emp) {
      const m = this.db.members.find((x) => x.emp_id === emp);
      if (!m || !this.me) return false;
      return this.me.role === 'mgr' || (this.me.role === 'sup' && m.role === 'tl' && m.store === this.me.store);
    }
    async addMember({ emp_id, name, role, store, shift, code }) {
      const me = this.me;
      if (!me || me.role === 'tl') throw new Error('denied');
      if (me.role === 'sup' && (role !== 'tl' || store !== me.store)) throw new Error('denied');
      if (String(code).length < 4) throw new Error('weak_code');
      if (this.db.members.some((m) => m.emp_id === emp_id)) throw new Error('exists');
      this.db.members.push({ emp_id, name, role, store: role === 'mgr' ? null : store, shift: shift || null, active: true, code, fails: 0 });
      this.saveDb(); this.emit({});
    }
    async setCode(emp, code) {
      if (!this.manages(emp)) throw new Error('denied');
      if (String(code).length < 4) throw new Error('weak_code');
      const m = this.db.members.find((x) => x.emp_id === emp); m.code = code; m.fails = 0; m.locked_until = null; this.saveDb();
    }
    async changeCode(oldc, newc) {
      const m = this.db.members.find((x) => x.emp_id === this.me.emp_id);
      if (m.code !== oldc) throw new Error('bad_login');
      if (String(newc).length < 4) throw new Error('weak_code');
      m.code = newc; this.saveDb();
    }
    async setActive(emp, active) {
      if (!this.manages(emp)) throw new Error('denied');
      if (emp === this.me.emp_id) throw new Error('self');
      this.db.members.find((x) => x.emp_id === emp).active = active; this.saveDb(); this.emit({});
    }
    async updateMember(emp, { name, shift, store }) {
      if (!this.manages(emp)) throw new Error('denied');
      const m = this.db.members.find((x) => x.emp_id === emp);
      if (name) m.name = name; if (shift) m.shift = shift; if (store && this.me.role === 'mgr' && m.role !== 'mgr') m.store = store;
      this.saveDb(); this.emit({});
    }
    async sync() { this.emit({}); }
    resetDemo() { ['.db', '.docs', '.feed', '.session'].forEach((k) => LS.removeItem(this.K + k)); }
    // trial only: open a made-up store as a role, or switch role. Never touches the cloud.
    trialAs(store, role) {
      if (!this.trial) throw new Error('bad_login');
      const m = role === 'mgr' ? this.db.members.find((x) => x.role === 'mgr')
        : this.db.members.find((x) => x.store === store && x.role === role);
      if (!m) throw new Error('bad_login');
      jset(this.K + '.session', m.emp_id);
      this.me = this.meFor(m.emp_id); this.emit({});
      return this.me;
    }
  }

  // ---------------- Supabase backend ----------------
  class Cloud extends Base {
    constructor(cfg) {
      super('merar.cloud');
      this.mode = 'cloud';
      this.sb = window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_KEY, {
        auth: { persistSession: true, autoRefreshToken: true, storageKey: 'merar.auth' },
      });
      this.queue = jget('merar.cloud.queue', []);
      this.since = jget('merar.cloud.since', null);
      this.me = jget('merar.cloud.me', null);
      this.status = navigator.onLine ? 'connecting' : 'offline';
      this.storeCache = jget('merar.cloud.stores', []);
      addEventListener('online', () => { this.status = 'connecting'; this.sync(); });
      addEventListener('offline', () => { this.status = 'offline'; this.emit({}); });
      document.addEventListener('visibilitychange', () => { if (!document.hidden) this.sync(); });
    }
    setStatus(s) { if (this.status !== s) { this.status = s; this.emit({ status: s }); } }
    async ensureSession() {
      const { data } = await this.sb.auth.getSession();
      if (data && data.session) return data.session;
      const r = await this.sb.auth.signInAnonymously();
      if (r.error) throw r.error;
      return r.data.session;
    }
    hasKey() { return !!LS.getItem('merar.key'); }
    async keyLogin(store) {
      await this.ensureSession();
      try { const me = await this.rpc('merar_key_login', { p_key: LS.getItem('merar.key') || '', p_store: store }); this.setMe(me); this.sync(); this.subscribe(); return me; }
      catch (e) { if (/bad_key/.test(e.message)) LS.removeItem('merar.key'); throw e; }
    }
    async newKey() { const k = await this.rpc('merar_new_key'); LS.removeItem('merar.key'); return k; }
    async rpc(fn, args) {
      const { data, error } = await this.sb.rpc(fn, args || {});
      if (error) throw new Error(error.message || String(error));
      if (data && data.error) throw new Error(data.error);
      return data;
    }
    async init() {
      if (!navigator.onLine) { this.setStatus('offline'); return this.me; }
      try {
        await this.ensureSession();
        let me = await this.rpc('merar_me');
        const key = LS.getItem('merar.key'), br = LS.getItem('merar.branch');
        if (!me && key && br) {
          try { me = await this.rpc('merar_key_login', { p_key: key, p_store: br }); }
          catch (e) { if (/bad_key/.test(e.message)) LS.removeItem('merar.key'); else if (/no_store/.test(e.message)) LS.removeItem('merar.branch'); else throw e; }
        }
        this.setMe(me);
        if (me) { this.rpc('merar_touch').catch(() => {}); this.sync(); this.subscribe(); }
      } catch (e) {
        console.warn(e); this.setStatus('error');
      }
      return this.me;
    }
    setMe(me) {
      const changed = JSON.stringify(me) !== JSON.stringify(this.me);
      this.me = me || null; jset('merar.cloud.me', this.me);
      if (changed && me) { this.docs = {}; this.since = null; this.save(); jset('merar.cloud.since', null); }
    }
    async needsSetup() { await this.ensureSession(); return !!(await this.rpc('merar_needs_setup')); }
    async bootstrap(emp, name, code) { await this.ensureSession(); const me = await this.rpc('merar_bootstrap', { p_emp: emp, p_name: name, p_code: code }); this.setMe(me); this.sync(); this.subscribe(); return me; }
    async login(emp, code) {
      await this.ensureSession();
      const me = await this.rpc('merar_login', { p_emp: String(emp).trim(), p_code: code });
      this.setMe(me); this.sync(); this.subscribe(); return me;
    }
    async logout() {
      try { await this.rpc('merar_logout'); } catch {}
      if (this.chan) { this.sb.removeChannel(this.chan); this.chan = null; }
      this.me = null; jset('merar.cloud.me', null);
      this.docs = {}; this.queue = []; this.since = null; this.save(); jset('merar.cloud.queue', []); jset('merar.cloud.since', null);
    }
    subscribe() {
      if (this.chan || !this.me) return;
      const filter = this.me.role === 'mgr' ? {} : { filter: `store=eq.${this.me.store}` };
      this.chan = this.sb.channel('merar-docs')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'docs', ...filter }, (p) => {
          if (p.new && p.new.kind) { this.ingest([p.new], true); }
        })
        .subscribe((s) => { if (s === 'SUBSCRIBED') this.setStatus('live'); if (s === 'CHANNEL_ERROR' || s === 'TIMED_OUT') this.setStatus('error'); });
    }
    ingest(rows, live) {
      let n = 0;
      const pending = new Set(this.queue.map((q) => key(q.store, q.kind, q.id)));
      for (const r of rows) {
        if (!canRead(this.me, r.store, r.kind, r.id)) continue;
        const k = key(r.store, r.kind, r.id);
        if (pending.has(k)) continue; // our own unsent edit wins until it is flushed
        const cur = this.docs[k];
        if (cur && cur.updated_at && cur.updated_at >= r.updated_at && cur.synced) continue;
        this.docs[k] = { data: r.data, deleted: r.deleted, updated_at: r.updated_at, updated_by: r.updated_by, synced: true };
        if (live && r.updated_by && this.me && r.updated_by !== this.me.emp_id) { n++; this.log({ store: r.store, by: r.updated_by, kind: r.kind, text: r.kind }); }
        if (!this.since || r.updated_at > this.since) this.since = r.updated_at;
      }
      jset('merar.cloud.since', this.since);
      this.save();
      if (n) this.unseen += n;
      this.emit({ remote: true, count: n });
    }
    async pull() {
      const first = !this.since;
      if (first && Object.keys(this.docs).length) jset('merar.cloud.backup', { at: new Date().toISOString(), docs: this.docs });
      let from = this.since ? new Date(new Date(this.since).getTime() - 3000).toISOString() : '1970-01-01T00:00:00Z';
      const all = [];
      for (let page = 0; page < 50; page++) {
        const { data, error } = await this.sb.from('docs').select('*').gt('updated_at', from).order('updated_at').limit(1000);
        if (error) throw error;
        all.push(...data);
        if (data.length < 1000) break;
        from = data[data.length - 1].updated_at;
      }
      if (first) { const keep = {}; for (const q of this.queue) { const k = key(q.store, q.kind, q.id); if (this.docs[k]) keep[k] = this.docs[k]; } this.docs = keep; }
      this.ingest(all, false);
      const st = await this.sb.from('stores').select('*').order('code');
      if (!st.error) { this.storeCache = st.data; jset('merar.cloud.stores', st.data); }
    }
    async flush() {
      while (this.queue.length) {
        const q = this.queue[0];
        try {
          const { data, error } = await this.sb.rpc('merar_put', { p_store: q.store, p_kind: q.kind, p_id: q.id, p_patch: q.patch, p_deleted: q.deleted ?? null });
          if (error) {
            if (/row-level|denied|permission/i.test(error.message)) { this.queue.shift(); this.emit({ error: 'denied' }); }
            else throw error;
          } else {
            this.queue.shift();
            const k = key(q.store, q.kind, q.id);
            if (!this.queue.some((x) => key(x.store, x.kind, x.id) === k)) this.docs[k] = { data: data.data, deleted: data.deleted, updated_at: data.updated_at, updated_by: data.updated_by, synced: true };
          }
          jset('merar.cloud.queue', this.queue);
        } catch (e) { console.warn('flush paused', e); this.save(); return false; }
      }
      this.save();
      return true;
    }
    async sync() {
      if (!this.me || this.syncing) return;
      if (!navigator.onLine) { this.setStatus('offline'); return; }
      this.syncing = true;
      try {
        const me = await this.rpc('merar_me');
        if (!me) { this.me = null; jset('merar.cloud.me', null); this.emit({ signedOut: true }); return; }
        if (me.store !== this.me.store || me.role !== this.me.role || me.shift !== this.me.shift) this.setMe(me);
        await this.flush();
        await this.pull();
        this.subscribe();
        this.setStatus(this.chan ? 'live' : 'synced');
      } catch (e) { console.warn(e); this.setStatus('error'); }
      finally { this.syncing = false; this.emit({}); }
    }
    async put(store, kind, id, patch, opts = {}) {
      if (!canWrite(this.me, store, kind, id)) throw new Error('denied');
      this.applyLocal(store, kind, id, patch, opts.deleted);
      this.queue.push({ store, kind, id, patch: clone(patch || {}), deleted: opts.deleted });
      jset('merar.cloud.queue', this.queue);
      if (opts.log) this.log({ store, by: this.me.name, role: this.me.role, text: opts.log });
      this.save(); this.emit({ local: true });
      if (navigator.onLine) this.flush().then(() => this.emit({}));
    }
    list(store, kind) { return super.list(store, kind); }
    async stores() {
      if (navigator.onLine) { const st = await this.sb.from('stores').select('*').order('code'); if (!st.error) { this.storeCache = st.data; jset('merar.cloud.stores', st.data); } }
      return this.storeCache;
    }
    async addStore(code, name, city) { const { error } = await this.sb.from('stores').insert({ code, name, city: city || 'Riyadh' }); if (error) throw new Error(error.message); this.emit({}); }
    async members() { const { data, error } = await this.sb.from('members').select('emp_id,name,role,store,shift,active,last_seen').order('name'); if (error) throw new Error(error.message); return data; }
    async people() { return (await this.rpc('merar_people')) || []; }
    async directory() { return (await this.rpc('merar_directory')) || []; }
    async addMember(m) { await this.rpc('merar_add_member', { p_emp: m.emp_id, p_name: m.name, p_role: m.role, p_store: m.store || null, p_shift: m.shift || '', p_code: m.code }); this.emit({}); }
    async setCode(emp, code) { await this.rpc('merar_set_code', { p_emp: emp, p_code: code }); }
    async changeCode(o, n) { await this.rpc('merar_change_code', { p_old: o, p_new: n }); }
    async setActive(emp, a) { await this.rpc('merar_set_active', { p_emp: emp, p_active: a }); this.emit({}); }
    async updateMember(emp, { name, shift, store }) { await this.rpc('merar_update_member', { p_emp: emp, p_name: name || '', p_shift: shift || '', p_store: store || '' }); this.emit({}); }
  }

  // private management link: https://site/#k=KEY. The key goes to this device's storage and out of the address bar.
  { const m = /[#&]k=([0-9a-f]{32,})/i.exec(location.hash); if (m) { LS.setItem('merar.key', m[1]); history.replaceState(null, '', location.pathname + location.search); } }
  const cfg = window.MERAR_CONFIG || {};
  const useCloud = cfg.SUPABASE_URL && cfg.SUPABASE_KEY && window.supabase && !/demo=1/.test(location.search) && !TRIAL;
  window.MerarData = { merge, canRead, canWrite, TL_KINDS, db: useCloud ? new Cloud(cfg) : new Demo() };
})();
