// OS 2027 als iPhone-Widget. Für die kostenlose App Scriptable.
// Einmal starten und anmelden. Das Passwort wird nicht gespeichert, nur ein Zugang im Schlüsselbund des iPhones.
const URL_ = '__URL__', KEY = '__KEY__', APP = '__APP__', KC = 'os27';
const fm = FileManager.local(), CACHE = fm.joinPath(fm.documentsDirectory(), 'os27.json');

/* ---------- Datum: ein Tag endet um 3 Uhr nachts ---------- */
const P2 = n => String(n).padStart(2, '0'), iso = d => `${d.getFullYear()}-${P2(d.getMonth() + 1)}-${P2(d.getDate())}`;
const D = s => { const [y, m, d] = s.split('-'); return new Date(+y, m - 1, +d, 12) }, dd = (a, b) => Math.round((D(b) - D(a)) / 864e5), add = (s, n) => { const d = D(s); d.setDate(d.getDate() + n); return iso(d) };
const T = iso(new Date(Date.now() - 3 * 36e5));

/* ---------- Datenbank ---------- */
let A = Keychain.contains(KC) ? JSON.parse(Keychain.get(KC)) : null, rows = {}, off = false;
const call = async (path, method, headers, body) => {
  const r = new Request(URL_ + path); r.method = method; r.timeoutInterval = 12; r.headers = { apikey: KEY, 'Content-Type': 'application/json', ...headers }; if (body) r.body = JSON.stringify(body);
  const t = await r.loadString(); return { s: r.response.statusCode, j: t ? JSON.parse(t) : null };
};
const token = async (type, body) => {
  const { s, j } = await call('/auth/v1/token?grant_type=' + type, 'POST', {}, body);
  if (s >= 500 || s == 429) throw new Error('server');
  if (s >= 400) { if (type == 'refresh_token') { Keychain.remove(KC); A = null } throw new Error('auth') }
  A = { a: j.access_token, r: j.refresh_token, x: Date.now() + j.expires_in * 1000 }; Keychain.set(KC, JSON.stringify(A));
};
const api = async (path, method = 'GET', headers = {}, body, again = true) => {
  if (A.x - Date.now() < 60000) await token('refresh_token', { refresh_token: A.r });
  const r = await call('/rest/v1/' + path, method, { Authorization: 'Bearer ' + A.a, ...headers }, body);
  if (r.s == 401 && again) { A.x = 0; return api(path, method, headers, body, false) }
  if (r.s >= 400) throw new Error('http ' + r.s); return r.j;
};
const load = async () => {
  const q = `(id.in.(cfg,"ziel:gmat","day:${T}"),id.like."own:*",and(id.like."todo:*",or(data->>d.is.null,data->>d.eq.${T})))`;
  try { rows = Object.fromEntries((await api('items?select=id,data,ts&deleted=is.false&limit=1000&or=' + encodeURIComponent(q))).map(x => [x.id, x])); fm.writeString(CACHE, JSON.stringify(rows)) }
  catch (e) { off = true; if (A && fm.fileExists(CACHE)) rows = JSON.parse(fm.readString(CACHE)) }
};
const save = async list => {
  const up = list.map(([id, data]) => ({ id, data, ts: Math.max(Date.now(), (rows[id]?.ts || 0) + 1), deleted: false }));
  await api('items?on_conflict=user_id,id', 'POST', { Prefer: 'resolution=merge-duplicates,return=minimal' }, up); for (const x of up) rows[x.id] = x; fm.writeString(CACHE, JSON.stringify(rows));
};

/* ---------- Gleiche Regeln wie in der App ---------- */
const cfg = () => rows.cfg?.data, day = () => ({ g: 0, s: 0, o: {}, h: [], ...rows['day:' + T]?.data });
const from = t => (t.f || '') > (t.a || '') ? t.f : t.a || '', todos = () => Object.values(rows).filter(r => r.id.startsWith('todo:') && r.data).map(r => ({ ...r.data, id: r.id })).sort((a, b) => a.c - b.c);
const list = () => todos().filter(t => t.d ? t.d == T : from(t) <= T), frog = () => { const l = list().filter(t => t.f); return l.find(t => t.f == T) || l.sort((a, b) => b.f.localeCompare(a.f))[0] };
const rest = () => { const f = frog(); return list().filter(t => t.id != f?.id).sort((a, b) => !!a.d - !!b.d) };
const score = () => { const w = t => ['gmat', 'sport', 'bew'].includes(t.k) || rows[t.k] ? 2 : 1, l = list(), n = cfg().habits.length, s = (a, f) => a.reduce((x, t) => x + f(t), 0); return { q: s(l, w) + n, p: s(l, t => t.d ? w(t) : 0) + (frog()?.d ? 1 : 0) + day().h.slice(1, n).filter(Boolean).length } };
const stamp = () => { const d = day(), h = [...d.h]; h[0] = frog()?.d ? 1 : 0; for (let i = 0; i < cfg().habits.length; i++) h[i] = h[i] || 0; return ['day:' + T, { ...d, h, ...score() }] };
const put = async (id, data) => { rows[id] = { id, ts: rows[id]?.ts || 0, data }; await save([[id, data], stamp()]) };
const tick = async id => { const t = rows[id]?.data; if (t) await put(id, { ...t, d: t.d ? null : T }) };
const habit = async i => { const d = day(), h = [...d.h]; for (let j = 0; j < i; j++) h[j] = h[j] || 0; h[i] = h[i] ? 0 : 1; rows['day:' + T] = { id: 'day:' + T, ts: rows['day:' + T]?.ts || 0, data: { ...d, h } }; await save([stamp()]) };
const mk = v => { const m = v.match(/(\d+(?:[.,]\d+)?)\s*(min|h\b|std|stunde)/i), n = m ? parseFloat(m[1].replace(',', '.')) / (/min/i.test(m[2]) ? 60 : 1) : 1, k = /gmat|quant|verbal/i.test(v) ? 'gmat' : /bewerb/i.test(v) ? 'bew' : /gym|sport|laufen|joggen|workout/i.test(v) ? 'sport' : ''; return k ? { t: v, k, v: k == 'gmat' ? Math.min(16, n) : 1 } : { t: v } };
const neu = (t, x = {}) => put('todo:' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7), { ...mk(t), ...x, c: Date.now() });
const when = () => {
  const c = cfg(), m = T.slice(5), n = (x, t) => `${x} ${x == 1 ? 'Tag' : 'Tage'} bis ${t}`, d = c.dates.filter(q => q[2] >= T && !(q[0] == 'GMAT' && rows['ziel:gmat']?.data.f)).sort((a, b) => a[2].localeCompare(b[2]))[0];
  return m == c.born.slice(5) ? 'Happy Birthday' : m >= '12-24' && m <= '12-26' ? 'Frohe Weihnachten' : m >= '12-12' && m < '12-24' ? n(dd(T, T.slice(0, 4) + '-12-24'), 'Heiligabend') : T < c.year + '-01-01' ? n(dd(T, c.year + '-01-01'), c.year) : d ? d[2] == T ? 'Heute: ' + d[0] : n(dd(T, d[2]), d[0]) : n(dd(T, c.year + '-12-31') + 1, c.year + 1);
};

/* ---------- Aussehen ---------- */
const W = new Color('#ffffff'), S = new Color('#c9d6f5'), LOW = new Color('#ffffff', .28), run = q => { const u = URLScheme.forRunningScript(); return u + (u.includes('?') ? '&' : '?') + q };
const text = (p, s, font, c = W, n = 1) => { const t = p.addText(s); t.font = font; t.textColor = c; t.lineLimit = n; t.minimumScaleFactor = .8; return t };
const icon = (p, on, size, c = W) => { const i = p.addImage(SFSymbol.named(on ? 'checkmark.circle.fill' : 'circle').image); i.imageSize = new Size(size, size); i.tintColor = c; return i };
/* Tagesstand als Striche, die Marke steht bei 70 Prozent */
const bar = (w, n) => {
  const { p, q } = score(), c = new DrawContext(), h = 16; c.size = new Size(w, h); c.opaque = false; c.respectScreenScale = true;
  for (let i = 0; i < n; i++) { const k = i == Math.round(.7 * (n - 1)), on = i < Math.round(p / q * n), l = k ? h : 11, r = new Path(); r.addRoundedRect(new Rect(i * (w - 3) / (n - 1), h - l, 3, l), 1.5, 1.5); c.addPath(r); c.setFillColor(on || k ? W : LOW); c.fillPath() }
  return c.getImage();
};
const row = (p, id, on, s, font, size, link, n = 1) => { const r = p.addStack(); r.centerAlignContent(); r.spacing = 9; if (link) r.url = run(id); icon(r, on, size, on ? S : W); text(r, s, font, on ? S : W, n); r.addSpacer(); return r };
const build = fam => {
  const w = new ListWidget(), F = Font, small = fam == 'small', lock = fam.startsWith('accessory'); w.url = run('auf=1'); w.refreshAfterDate = new Date(Date.now() + 15 * 6e4);
  if (!lock) { const g = new LinearGradient(); g.colors = [new Color('#1b3f94'), new Color('#0a1838'), new Color('#030814')]; g.locations = [0, .55, 1]; g.startPoint = new Point(0, 0); g.endPoint = new Point(1, 1); w.backgroundGradient = g; w.setPadding(14, 16, 14, 16) }
  if (!A || !cfg()) { text(w, A ? 'Keine Verbindung' : 'Antippen und anmelden', F.semiboldRoundedSystemFont(lock ? 13 : 16), W, 2); return w }
  const f = frog(), R = rest(), left = R.filter(t => !t.d).length, open = left ? `${left} ${left == 1 ? 'To-do' : 'To-dos'} offen` : 'Alles erledigt';
  if (fam == 'accessoryInline') { text(w, f && !f.d ? f.t : open, F.systemFont(12)); return w }
  if (fam == 'accessoryCircular') { const { p, q } = score(); w.addSpacer(); const t = text(w, Math.round(p / q * 100) + '%', F.boldRoundedSystemFont(17)); t.centerAlignText(); w.addSpacer(); return w }
  if (lock) { row(w, '', !!f?.d, f?.t || 'Frog festlegen', F.semiboldRoundedSystemFont(15), 15, false, 2); text(w, open, F.systemFont(13), S); return w }
  text(w, 'Eat the frog', F.mediumRoundedSystemFont(12), S); w.addSpacer(3);
  row(w, f ? 'td=' + f.id : 'auf=1', !!f?.d, f?.t || 'Frog festlegen', F.boldRoundedSystemFont(small ? 17 : 19), small ? 20 : 24, !small, small ? 3 : fam == 'large' ? 2 : 1);
  if (small) { w.addSpacer(); text(w, open, F.mediumRoundedSystemFont(13), S); w.addSpacer(6); w.addImage(bar(126, 18)).imageSize = new Size(126, 16); return w }
  const big = fam != 'medium', max = big ? 7 : 2; w.addSpacer(big ? 14 : 8); const li = w.addStack(); li.layoutVertically(); li.spacing = big ? 10 : 7;
  for (const t of R.slice(0, max)) row(li, 'td=' + t.id, !!t.d, t.t, F.mediumRoundedSystemFont(big ? 16 : 15), big ? 21 : 19, true);
  if (!R.length) text(li, 'Keine weiteren To-dos', F.mediumRoundedSystemFont(15), S);
  w.addSpacer();
  if (big) { const h = day().h; for (let i = 1; i < cfg().habits.length; i++) { row(w, 'hab=' + i, !!h[i], cfg().habits[i], F.mediumRoundedSystemFont(15), 19, true); w.addSpacer(7) } w.addSpacer(5) }
  const b = w.addStack(); b.centerAlignContent(); b.addImage(bar(120, 21)).imageSize = new Size(120, 16); b.addSpacer(); text(b, (off ? 'Offline, ' : '') + (left > max && !big ? `+${left - max} weitere` : when()), F.mediumRoundedSystemFont(12), S);
  return w;
};

/* ---------- In der App: anmelden, abhaken, eintragen ---------- */
const ask = async (title, ok, ...f) => { const a = new Alert(); a.title = title; for (const [n, s] of f) s ? a.addSecureTextField(n) : a.addTextField(n); a.addAction(ok); a.addCancelAction('Abbrechen'); return await a.presentAlert() < 0 ? null : f.map((_, i) => a.textFieldValue(i).trim()) };
const note = async s => { const a = new Alert(); a.title = s; a.addAction('OK'); await a.presentAlert() };
const today = async () => {
  const t = new UITable(); t.showSeparators = true;
  const line = (s, sub, fn) => { const r = new UITableRow(); r.height = 58; r.dismissOnSelect = false; const c = r.addText(s, sub || undefined); c.titleFont = Font.mediumRoundedSystemFont(18); c.subtitleFont = Font.systemFont(13); r.onSelect = async () => { try { await fn() } catch { await note('Keine Verbindung. Nichts geändert.'); await load() } draw(); t.reload() }; t.addRow(r) };
  const box = x => (x ? '●  ' : '○  '), add1 = async (q, x, old) => { const v = await ask(q, 'Eintragen', ['Was?']); if (v?.[0]) { if (old) { const { k: _, v: __, ...r } = rows[old.id].data; await put(old.id, { ...r, ...mk(v[0]) }) } else await neu(v[0], x) } };
  const draw = () => {
    t.removeAllRows(); const f = frog(), m = todos().find(x => !x.d && x.f == add(T, 1)), h = day().h;
    line(f ? box(f.d) + f.t : 'Frog festlegen', f ? 'Eat the frog' : '', () => f ? tick(f.id) : add1('Frog für heute', { f: T }));
    for (const x of rest()) line(box(x.d) + x.t, '', () => tick(x.id));
    for (let i = 1; i < cfg().habits.length; i++) line(box(h[i]) + cfg().habits[i], 'Routine', () => habit(i));
    line('+  Neues To-do', '', () => add1('Neues To-do')); line('+  Frog für morgen', m?.t, () => add1('Frog für morgen', { f: add(T, 1) }, m)); line('OS öffnen', '', () => Safari.open(APP));
  };
  draw(); await t.present();
};

/* ---------- Start ---------- */
const inWidget = config.runsInWidget || config.runsInAccessoryWidget;
if (!inWidget && !A) { const v = await ask('OS 2027', 'Anmelden', ['E-Mail'], ['Passwort', 1]); if (v) try { await token('password', { email: v[0], password: v[1] }) } catch (e) { await note(e.message == 'auth' ? 'E-Mail oder Passwort stimmt nicht.' : 'Keine Verbindung.') } }
if (A) await load();
if (!inWidget && cfg()) {
  const q = args.queryParameters || {};
  if (q.td || q.hab) try { await (q.td ? tick(q.td) : habit(+q.hab)) } catch { await note('Keine Verbindung. Nichts geändert.'); await load() }
  await today();
}
Script.setWidget(build(config.widgetFamily || 'large'));
Script.complete();
