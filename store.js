/* Speicher: arbeitet immer zuerst auf dem Gerät und gleicht dann mit der Datenbank ab.
   Jeder Eintrag ist eine Zeile {d: Daten oder null, t: Zeitpunkt der Änderung}. Die neuere Änderung gewinnt. */
import cfg from './config.js';

const LS = 'os27.rows', LA = 'os27.auth', LM = 'os27.meta';
const read = (k, f) => { try { return JSON.parse(localStorage.getItem(k)) ?? f } catch { return f } };
let rows = read(LS, {}), meta = read(LM, { dirty: {}, cur: '', uid: '', ok: 0 }), auth = read(LA, null);
let onChange = () => {}, onStatus = () => {}, state = 'idle', busy = null, again = false, timer = 0, full = false, eigen = 0;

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
  rows[id] = { d, t: Math.max(Date.now(), (rows[id]?.t || 0) + 1) };
  meta.dirty[id] = 1; eigen++; save(); clearTimeout(timer); timer = setTimeout(sync, 700);
};
export const del = id => { const old = get(id); put(id, null); return old };
/* Alle Einträge löschen. Ziele, Termine und Sprüche bleiben. Die Marke sorgt dafür, dass jedes Gerät alles Ältere verwirft,
   auch was dort noch ohne Internet eingetragen wurde. */
const KEEP = /^(cfg|txt|wz|wipe|own:.*)$/;
const clean = () => {
  const at = rows.wipe?.d?.at; if (!at) return false; let n = false;
  for (const k of Object.keys(rows)) if (!KEEP.test(k) && rows[k].d && rows[k].t <= at) { rows[k] = { d: null, t: at + 1 }; meta.dirty[k] = 1; n = true }
  return n;
};
export const wipe = () => { put('wipe', { at: Math.max(Date.now(), ...Object.values(rows).map(r => r.t)) }); clean(); save() };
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
  if (meta.uid && meta.uid != a.uid) { rows = {}; meta = { dirty: {}, cur: '', uid: '', ok: 0 } }
  meta.uid = a.uid; setAuth(a); save(); await sync();
};
export const logout = () => { setAuth(null); rows = {}; meta = { dirty: {}, cur: '', uid: '', ok: 0 }; save(); setState('idle') };
const lock = f => navigator.locks ? navigator.locks.request('os27.auth', f) : f();
const token = force => lock(async () => {
  auth = read(LA, auth); if (!auth) throw new AuthError('none');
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
const pull = async () => {
  let changed = false, cur = meta.cur;
  const from = cur ? new Date(new Date(cur) - 15000).toISOString() : '1970-01-01T00:00:00Z';
  for (let off = 0; ; off += 500) {
    const list = await (await api(`items?select=id,data,ts,deleted,updated_at&updated_at=gte.${encodeURIComponent(from)}&order=updated_at.asc,id.asc&limit=500&offset=${off}`)).json();
    for (const x of list) {
      if (x.updated_at > cur) cur = x.updated_at;
      if (x.ts > (rows[x.id]?.t || 0)) { rows[x.id] = { d: x.deleted ? null : x.data, t: x.ts }; delete meta.dirty[x.id]; changed = true }
    }
    if (list.length < 500) break;
  }
  meta.cur = cur; return changed;
};
const push = async () => {
  const ids = Object.keys(meta.dirty);
  for (let i = 0; i < ids.length; i += 200) {
    const part = ids.slice(i, i + 200).filter(id => rows[id]), sent = part.map(id => rows[id].t);
    if (part.length) await api('items?on_conflict=user_id,id', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify(part.map(id => ({ id, data: rows[id].d, ts: rows[id].t, deleted: !rows[id].d }))) });
    part.forEach((id, n) => { if (rows[id]?.t == sent[n]) delete meta.dirty[id] });
    save();
  }
};
export function sync() {
  if (!configured() || !auth) return Promise.resolve();
  if (busy) { again = true; return busy }
  busy = (async () => {
    setState('busy');
    try {
      let changed = await pull(); if (clean()) changed = true; save(); if (changed) onChange();
      await push(); meta.ok = Date.now(); save(); setState('ok');
    } catch (e) { setState(e instanceof AuthError ? 'auth' : 'off') }
    finally { busy = null; if (again) { again = false; clearTimeout(timer); timer = setTimeout(sync, 300) } }
  })();
  return busy;
}
export const synced = () => !!meta.ok;
addEventListener('storage', e => {
  if (e.key == LS) { rows = read(LS, {}); onChange() }
  if (e.key == LM) meta = read(LM, meta);
  if (e.key == LA) { auth = read(LA, null); onChange() }
});
addEventListener('online', sync); addEventListener('offline', () => setState('off'));
document.addEventListener('visibilitychange', () => { if (!document.hidden) sync() });
setInterval(() => { if (!document.hidden) sync() }, 30000);

/* ---------- Sicherung ---------- */
const OK = /^(cfg|wz|txt|(day|todo|own|app|test|ziel|geld|konto|kurs|fix|rb):[\w-]+)$/;
export const backup = () => JSON.stringify({ v: 1, rows: Object.fromEntries(Object.entries(rows).filter(([, r]) => r.d).map(([k, r]) => [k, r.d])) }, null, 1);
export const restore = text => {
  const j = JSON.parse(text), e = Object.entries(j?.rows || {}).filter(([k, d]) => OK.test(k) && d && typeof d == 'object');
  if (j?.v != 1 || !e.length) throw new Error('format');
  for (const [k, d] of e) { rows[k] = { d, t: Math.max(Date.now(), (rows[k]?.t || 0) + 1) }; meta.dirty[k] = 1 }
  save(); sync(); return e.length;
};
