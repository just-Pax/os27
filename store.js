/* Speicher: arbeitet immer zuerst auf dem Gerät und gleicht dann mit der Datenbank ab.
   Jeder Eintrag ist eine Zeile {d: Daten oder null, t: Zeitpunkt der Änderung}. Die neuere Änderung gewinnt. */
import cfg from './config.js';

const LS = 'os27.rows', LA = 'os27.auth', LM = 'os27.meta';
const read = (k, f) => { try { return JSON.parse(localStorage.getItem(k)) ?? f } catch { return f } };
let rows = read(LS, {}), meta = read(LM, { dirty: {}, cur: '', uid: '', ok: 0 }), auth = read(LA, null);
let onChange = () => {}, onStatus = () => {}, state = 'idle', busy = null, again = false, timer = 0, full = false, eigen = 0;

/* Ist der Speicher auf dem Gerät leer oder beschädigt, wird alles neu aus der Datenbank geholt */
for (const k of Object.keys(rows)) if (k.startsWith('bak:')) delete rows[k];
meta = { dirty: {}, cur: '', uid: '', ok: 0, ...meta, base: meta.base || {}, sent: {} }; if (!Object.keys(rows).length) meta.cur = '';
const leer = () => ({ dirty: {}, base: {}, sent: {}, cur: '', uid: '', ok: 0 });
navigator.storage?.persist?.().catch(() => {});

const save = () => {
  try { localStorage.setItem(LS, JSON.stringify(rows)); localStorage.setItem(LM, JSON.stringify(meta)); full = false }
  catch { full = true }
};
const setState = s => { state = s; onStatus() };
const setAuth = a => { auth = a; try { a ? localStorage.setItem(LA, JSON.stringify(a)) : localStorage.removeItem(LA) } catch { full = true } };

export const db = cfg;
export const configured = () => !!(cfg.url && cfg.key);
export const loggedIn = () => !!auth;
export const status = () => ({ state: full ? 'full' : state, dirty: Object.keys(meta.dirty).length, ok: meta.ok, email: auth?.email || '' });
export const listen = (change, stat) => { onChange = change; onStatus = stat };

/* Zählt nur Änderungen auf diesem Gerät, nicht was vom Abgleich kommt */
export const own = () => eigen;
export const get = id => rows[id]?.d ?? null;
export const all = p => Object.keys(rows).filter(k => k.startsWith(p) && rows[k].d).map(k => ({ ...rows[k].d, id: k }));
export const put = (id, data) => {
  const d = data ? { ...data } : null; if (d) delete d.id;
  if (!meta.dirty[id]) meta.base[id] = rows[id]?.d ?? null;
  rows[id] = { d, t: Math.max(Date.now(), (rows[id]?.t || 0) + 1) };
  meta.dirty[id] = 1; eigen++; save(); clearTimeout(timer); timer = setTimeout(sync, 700);
};
export const del = id => { const old = get(id); put(id, null); return old };
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

/* ---------- Anmeldung ---------- */
class AuthError extends Error {}
const authCall = async (type, body) => {
  const r = await fetch(`${cfg.url}/auth/v1/token?grant_type=${type}`, { method: 'POST', headers: { apikey: cfg.key, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  if (r.status >= 500 || r.status == 429) throw new Error('server');
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new AuthError(j.error_code || j.msg || 'auth');
  return { access: j.access_token, refresh: j.refresh_token, exp: Date.now() + j.expires_in * 1000, uid: j.user.id, email: j.user.email };
};
export const login = async (email, password) => {
  const a = await authCall('password', { email, password });
  if (meta.uid && meta.uid != a.uid) { if (Object.keys(meta.dirty).length) throw new Error('fremd'); rows = {}; meta = leer() }
  meta.uid = a.uid; setAuth(a); save(); await sync();
};
/* Abmelden geht erst, wenn alles in der Datenbank steht */
export const logout = async () => { await sync(); if (Object.keys(meta.dirty).length || state != 'ok') return false; setAuth(null); rows = {}; meta = leer(); save(); setState('idle'); return true };
const lock = f => navigator.locks ? navigator.locks.request('os27.auth', f) : f();
const token = force => lock(async () => {
  const z = read(LA, null); if (z && !(auth?.exp > z.exp && auth.uid == z.uid)) auth = z; else if (!z && !full) auth = null; if (!auth) throw new AuthError('none');
  if (!force && auth.exp - Date.now() > 60000) return auth.access;
  setAuth(await authCall('refresh_token', { refresh_token: auth.refresh })); return auth.access;
});

/* ---------- Abgleich ---------- */
const api = async (path, opt = {}, retry = true) => {
  const tk = await token(!retry);
  const r = await fetch(`${cfg.url}/rest/v1/${path}`, { ...opt, headers: { apikey: cfg.key, Authorization: 'Bearer ' + tk, 'Content-Type': 'application/json', ...opt.headers } });
  if (r.status == 401) { if (retry) return api(path, opt, false); throw new AuthError('401') }
  if (!r.ok) throw new Error('http ' + r.status);
  return r;
};
export const rpc = async (name, body) => (await api('rpc/' + name, { method: 'POST', body: JSON.stringify(body) })).json();
/* Zwei Geräte haben denselben Eintrag geändert: Feld für Feld zusammenführen. Stunden und Einheiten werden addiert, sonst gilt die neuere Änderung. */
const gleich = (a, b) => JSON.stringify(a ?? null) == JSON.stringify(b ?? null), obj = x => x && typeof x == 'object';
const misch = (b, l, r, neu, plus, k = '') => {
  if (gleich(l, r) || gleich(r, b)) return l; if (gleich(l, b)) return r;
  if (plus && k != 'p' && k != 'q' && k != 'h' && [l ?? 0, r ?? 0, b ?? 0].every(x => typeof x == 'number')) return Math.max(0, +((l ?? 0) + (r ?? 0) - (b ?? 0)).toFixed(2));
  if (Array.isArray(l) && Array.isArray(r)) return Array.from({ length: Math.max(l.length, r.length) }, (_, i) => misch(b?.[i], l[i], r[i], neu, false) ?? 0);
  if (obj(l) && obj(r) && !Array.isArray(l) && !Array.isArray(r)) { const o = {}; for (const f of new Set([...Object.keys(r), ...Object.keys(l)])) { const v = misch(b?.[f], l[f], r[f], neu, plus, f); if (v !== undefined) o[f] = v } return o }
  return neu ? l : r;
};
const heute = () => new Date().toLocaleDateString('sv');
const pull = async () => {
  /* Einmal am Tag alles vergleichen: Was in der Datenbank fehlt, wird aus diesem Gerät wiederhergestellt */
  const ganz = meta.full != heute() || !meta.cur, da = new Set(); if (ganz) meta.cur = '';
  let changed = false, cur = meta.cur;
  const from = cur ? new Date(new Date(cur) - 15000).toISOString() : '1970-01-01T00:00:00Z';
  for (let off = 0; ; off += 500) {
    const list = await (await api(`items?select=id,data,ts,deleted,updated_at&id=not.like.bak:*&updated_at=gte.${encodeURIComponent(from)}&order=updated_at.asc,id.asc&limit=500&offset=${off}`)).json();
    for (const x of list) {
      if (x.updated_at > cur) cur = x.updated_at;
      da.add(x.id); const L = rows[x.id];
      if (meta.dirty[x.id] && L) {
        const s = meta.sent[x.id], D = x.deleted ? null : x.data; if (x.ts == L.t && gleich(D, L.d)) continue; if (s && x.ts == s.t && gleich(D, s.d)) { meta.base[x.id] = s.d; continue }
        if (L.d && x.data && !x.deleted) { if (!gleich(x.data, meta.base[x.id])) { rows[x.id] = { d: misch(meta.base[x.id], L.d, x.data, L.t >= x.ts, x.id.startsWith('day:')), t: Math.max(Date.now(), L.t, x.ts) + 1 }; meta.base[x.id] = x.data; changed = true } continue }
      }
      if (x.ts > (L?.t || 0)) { rows[x.id] = { d: x.deleted ? null : x.data, t: x.ts }; delete meta.dirty[x.id]; delete meta.base[x.id]; changed = true }
    }
    if (list.length < 500) break;
  }
  if (ganz) { for (const [k, r] of Object.entries(rows)) if (r.d && !da.has(k) && !meta.dirty[k]) { meta.dirty[k] = 1; meta.base[k] = null; meta.bak = '' } meta.full = heute() }
  meta.cur = cur; return changed;
};
const push = async () => {
  const ids = Object.keys(meta.dirty);
  for (let i = 0; i < ids.length; i += 200) {
    const part = ids.slice(i, i + 200).filter(id => rows[id]), sent = part.map(id => rows[id]); part.forEach((id, n) => meta.sent[id] = sent[n]); save();
    if (part.length) await api('items?on_conflict=user_id,id', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify(part.map(id => ({ id, data: rows[id].d, ts: rows[id].t, deleted: !rows[id].d }))) });
    part.forEach((id, n) => { delete meta.sent[id]; if (rows[id]?.t == sent[n].t) { delete meta.dirty[id]; delete meta.base[id] } else meta.base[id] = sent[n].d });
    save();
  }
};
export function sync() {
  if (!configured() || !auth) return Promise.resolve();
  if (busy) { again = true; return busy }
  busy = (async () => {
    setState('busy');
    try {
      const changed = await pull(); save(); if (changed) onChange();
      await push(); meta.ok = Date.now(); save(); setState('ok'); if (meta.bak != heute()) await sichern().catch(() => {});
    } catch (e) { setState(e instanceof AuthError ? 'auth' : 'off') }
    finally { busy = null; if (again) { again = false; clearTimeout(timer); timer = setTimeout(sync, 300) } }
  })();
  return busy;
}
export const synced = () => !!meta.ok;
addEventListener('storage', e => {
  if (e.key == LS) { rows = read(LS, {}); onChange() }
  if (e.key == LM) meta = { ...leer(), ...read(LM, meta) };
  if (e.key == LA) { auth = read(LA, null); onChange() }
});
addEventListener('online', sync); addEventListener('offline', () => setState('off'));
document.addEventListener('visibilitychange', () => { if (!document.hidden) sync() });
setInterval(() => { if (!document.hidden) sync() }, 30000);

/* ---------- Sicherung ---------- */
const OK = /^(cfg|wz|txt|(day|todo|own|app|test|ziel|geld|konto|kurs|fix|rb):[\w-]+)$/;
export const backup = () => JSON.stringify({ v: 1, rows: Object.fromEntries(Object.entries(rows).filter(([, r]) => r.d).map(([k, r]) => [k, r.d])) }, null, 1);
/* Jeden Tag ein vollständiger Stand in der eigenen Datenbank. Die letzten 14 Tage und jeder Monatsanfang bleiben. */
const staende = async () => (await api('items?select=id,n:data->n&id=like.bak:*&deleted=is.false&order=id.desc&limit=200')).json();
const sichern = async (name = heute()) => {
  if (!rows.cfg?.d) return; const L = await staende(), n = Object.values(rows).filter(r => r.d).length, send = b => api('items?on_conflict=user_id,id', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify(b) });
  if (!L.some(x => x.id == 'bak:' + name)) await send([{ id: 'bak:' + name, data: { n, ...JSON.parse(backup()) }, ts: Date.now(), deleted: false }]);
  /* Sind plötzlich viel weniger Einträge da, wird nichts Altes aufgeräumt */
  const tage = L.filter(x => !/^bak:\d{4}-\d\d-01$/.test(x.id)).slice(14); if (tage.length && !L.some(x => x.n > n * 1.3)) await send(tage.map(x => ({ id: x.id, data: null, ts: Date.now(), deleted: true })));
  meta.bak = heute(); save();
};
export const sicherungen = async () => (await staende()).map(x => x.id.slice(4));
export const zurueck = async name => { const [x] = await (await api(`items?select=data&id=eq.${encodeURIComponent('bak:' + name)}`)).json(); if (!x?.data) throw new Error('fehlt'); await vorher(); return restore(JSON.stringify(x.data)) };
/* Vor jedem Laden wird der jetzige Stand gesichert */
export const vorher = () => sichern(new Date().toLocaleString('sv').slice(0, 19).replace(' ', '-').replace(/:/g, ''));
export const gesichert = () => meta.bak || '';
export const restore = text => {
  const j = JSON.parse(text), e = Object.entries(j?.rows || {}).filter(([k, d]) => OK.test(k) && d && typeof d == 'object');
  if (j?.v != 1 || !e.length) throw new Error('format');
  for (const [k, d] of e) { if (gleich(rows[k]?.d, d)) continue; if (!meta.dirty[k]) meta.base[k] = rows[k]?.d ?? null; rows[k] = { d, t: Math.max(Date.now(), (rows[k]?.t || 0) + 1) }; meta.dirty[k] = 1 }
  save(); sync(); return e.length;
};
