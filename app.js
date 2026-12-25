import * as S from './store.js';
import geld from './geld.js';
import rueck from './rueck.js';
{
const VERSION = '1';
const $ = s => document.querySelector(s), esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';'), DAY = 864e5;

/* ---------- Datum: überall Text wie 2027-01-14. Ein Tag endet um 3 Uhr nachts. ---------- */
const P2 = n => String(n).padStart(2, '0'), iso = d => `${d.getFullYear()}-${P2(d.getMonth() + 1)}-${P2(d.getDate())}`;
const D = s => { const [y, m, d] = s.split('-'); return new Date(+y, m - 1, +d, 12) };
const dd = (a, b) => Math.round((D(b) - D(a)) / DAY), add = (s, n) => { const d = D(s); d.setDate(d.getDate() + n); return iso(d) };
const TEST = location.hostname == '127.0.0.1' && localStorage.getItem('os27.now');
const real = () => TEST ? new Date(TEST) : new Date(), day0 = () => iso(new Date(real() - 3 * 36e5));
let T = day0();
const wd = (s = T) => (D(s).getDay() + 6) % 7, mon = () => add(T, -wd());
const num = x => (Math.round(x * 4) / 4).toLocaleString('de-DE'), fd = (s, o = { day: 'numeric', month: 'long' }) => D(s).toLocaleDateString('de-DE', o), sd = s => s ? fd(s, { day: '2-digit', month: '2-digit' }) : '';

/* ---------- Zustand der Ansicht ---------- */
let view = 'heute', open = '', plan1 = false, nd = '', tab = 'a', det = '', quick = false, mt = 0, undo = null, sure = '', alt = null, pending = false, dt = 0, C = null;
let theme = 'auto'; try { theme = localStorage.getItem('os27.theme') || 'auto' } catch {}

/* ---------- Daten ---------- */
const Y0 = () => C.year + '-01-01', Y1 = () => C.year + '-12-31', YL = () => dd(Y0(), Y1()) + 1, doy = () => dd(Y0(), T) + 1;
const phase = s => C.phases.find(p => s >= p.a && s <= p.b) || (s < C.phases[0].a ? C.phases[0] : C.phases.at(-1));
const day = s => { const d = S.get('day:' + s) || {}; return { g: 0, s: 0, ...d, o: d.o || {}, h: d.h || [] } };
const todos = () => S.all('todo:').sort((a, b) => a.c - b.c), owns = () => S.all('own:').sort((a, b) => a.c - b.c);
const apps = t => S.all('app:').filter(r => t ? r.tab == t : r.tab != 'm').sort((a, b) => t == 'm' ? (a.dl || '9').localeCompare(b.dl || '9') : b.c - a.c);
const isOwn = k => !!k?.startsWith('own:'), F = { gmat: 'g', sport: 's' };
const inDay = (d, k) => (isOwn(k) ? d.o?.[k] : d[F[k]]) || 0;
const days = (a, b) => S.all('day:').map(d => ({ ...d, day: d.id.slice(4) })).filter(d => d.day >= a && d.day <= b);
const sum = (k, a, b) => k == 'bew' ? apps().filter(r => r.date >= a && r.date <= b).length
  : days(a, b).reduce((s, d) => s + inDay(d, k), 0) + todos().filter(t => t.k == k && t.d && t.d >= a && t.d <= b).reduce((s, t) => s + (t.v || 1), 0);
const wv = k => isOwn(k) ? sum(k, '0', '9') : sum(k, mon(), add(mon(), 6)), yv = k => sum(k, Y0(), Y1());
/* Abgeschlossene Ziele: ziel:gmat hat den offiziellen Score, die anderen schließen sich selbst ab */
const fin = k => { const z = S.get('ziel:' + k); return z && (k != 'gmat' || z.f) ? z : null };
/* Abschnitt im Lernplan: l = lernen, p = Pause, leer = davor oder danach */
const seg = () => { const g = C.gmat; return fin('gmat') || T < g.a || T > g.b ? '' : T >= g.pa && T <= g.pb ? 'p' : 'l' };
const wz = () => S.get('wz') || {}, target = k => { const w = wz(); return isOwn(k) ? S.get(k)?.z || 0 : k == 'sport' ? (w.sp == phase(T).a ? w.sport : phase(T).s) : k == 'gmat' ? (w.gmat != null && (w.gs ?? 'l') == seg() ? w.gmat : seg() == 'l' ? C.goals.gmat.w : 0) : w[k] ?? C.goals[k].w };
const setTarget = (k, z) => { if (isOwn(k)) S.put(k, { ...S.get(k), z }); else S.put('wz', { ...wz(), [k]: z, ...(k == 'sport' ? { sp: phase(T).a } : k == 'gmat' ? { gs: seg() } : {}) }) };
const NAME = { gmat: 'GMAT', sport: 'Sport', bew: 'Bewerbungen' }, nameOf = k => isOwn(k) ? S.get(k)?.n || '' : NAME[k] || '', valid = k => !!nameOf(k);
/* Fertige Ziele fallen aus Wochenzielen und Vorschlägen, nur Sport läuft weiter. Bewerbungen erst, wenn beide Verträge unterschrieben sind. */
const base = () => [...(fin('gmat') ? [] : ['gmat']), 'sport', ...(fin('bew') || signed() >= C.contracts ? [] : ['bew'])];
/* GMAT früher geschafft: Der Termin gilt ab dem Tag als vorbei, für Countdown, Sprüche und Jahr */
const termine = () => { const z = fin('gmat'); return C.dates.map(d => d[0] == 'GMAT' && z && z.d < d[2] ? [d[0], fd(z.d), z.d] : d) };
/* Eigene Wochenziele: erledigte verschwinden am Montag, offene bleiben. */
const ownKeys = () => owns().filter(o => sum(o.id, '0', add(mon(), -1)) < o.z).map(o => o.id), goals = () => [...base(), ...ownKeys()].filter(k => target(k) > 0);
/* Wochenwert ändern: heute eintragen, beim Verringern notfalls frühere Tage kürzen. */
const setW = (k, v) => {
  let x = Math.max(0, v) - wv(k); const put = (s, n) => { const d = day(s); if (isOwn(k)) d.o = { ...d.o, [k]: n }; else d[F[k]] = n; S.put('day:' + s, d) };
  if (x > 0) return put(T, inDay(day(T), k) + x);
  for (const d of days(isOwn(k) ? '0' : mon(), T).sort((a, b) => b.day.localeCompare(a.day))) { const h = inDay(d, k), c = Math.min(h, -x); if (c > 0) { put(d.day, h - c); x += c } if (x > -.001) return }
  if (x < -.001) say('Der Rest kommt aus abgehakten To-dos.');
};
/* f = Tag als Frog, a = frühester Tag */
const from = t => (t.f || '') > (t.a || '') ? t.f : t.a || '', next = () => todos().filter(t => !t.d && from(t) > T).sort((a, b) => !!b.f - !!a.f);
const seen = t => t.d ? t.d == T : from(t) <= T, list = () => todos().filter(seen);
const frog = () => { const l = list().filter(t => t.f); return l.find(t => t.f == T) || l.sort((a, b) => b.f.localeCompare(a.f))[0] };
const tomorrow = () => todos().find(t => !t.d && t.f == add(T, 1));
/* Tagesstand: nur To-dos. Der Frog ist die eine Hälfte, alle anderen teilen sich die zweite. */
const score = () => { const l = list(), f = frog(), r = l.filter(t => t.id != f?.id), q = r.length ? r.filter(t => t.d).length / r.length : 0, p = Math.round(!f ? q * 100 : !r.length ? (f.d ? 100 : 0) : (f.d ? 50 : 0) + q * 50); return { tot: l.length ? 100 : 0, pt: p, p, won: p >= 75 } };
/* Einen früheren Tag ändern */
const setD = (k, s, v) => { const d = day(s), n = inDay(d, k) + Math.max(0, v) - sum(k, s, s); d[F[k]] = Math.max(0, n); S.put('day:' + s, d); if (n < 0) say('Der Rest kommt aus abgehakten To-dos.') };
/* Tagesstand festhalten, damit die Jahresansicht jeden Tag kennt. */
const stamp = () => { const d = day(T), s = score(), h = [...d.h]; h[0] = frog()?.d ? 1 : 0; if (h[0] != (d.h[0] || 0) || d.p != s.pt || d.q != s.tot) S.put('day:' + T, { ...d, h, p: s.pt, q: s.tot }) };
const signed = () => apps().filter(r => r.out == 'Signed').length, outc = r => r.out == 'Pending' && r.tab != 'm' && dd(r.last, T) >= 30 ? 'Ghosted' : r.out;
const pace = (k, t = T) => {
  if (k == 'sport') return Math.round(C.phases.reduce((s, p) => s + (t < p.a ? 0 : (dd(p.a, t > p.b ? p.b : t) + 1) / 7 * p.s), 0));
  const g = C.gmat, e = t > g.b ? g.b : t, n = dd(g.a, e) + 1, ps = Math.max(0, Math.min(dd(g.pa, g.pb) + 1, dd(g.pa, e) + 1)); return Math.min(soll('gmat'), Math.round(Math.max(0, n - ps) / 7 * g.h));
};
/* Ist das Ziel erreicht, sind alle Striche voll. Reichen 200 Bewerbungen oder 400 Stunden nicht, wächst das Ziel in Fünfzigern mit. */
const soll = k => { const Y = C.goals[k].Y, v = yv(k); return k == 'sport' || fin(k) || v < Y ? Y : Y + 50 * (Math.floor((v - Y) / 50) + 1) };
const voll = k => fin(k) ? 1 : Math.min(1, yv(k) / soll(k));
const plan = k => { if (fin(k)) return k == 'gmat' && fin(k).v < C.gmat.to ? `Mit ${fin(k).v} fertig` : 'Geschafft'; if (k == 'bew') return `${signed()} / ${C.contracts} Verträge`; const d = yv(k) - pace(k), s = k == 'gmat' ? C.gmat.a : Y0(); if (T < s && !yv(k)) return 'ab ' + fd(s); return Math.abs(d) < .5 ? 'im Plan' : `${num(Math.abs(d))}${k == 'gmat' ? ' h' : ''} ${d > 0 ? 'vor' : 'hinter'} Plan` };
const sig = k => apps(k).some(r => r.out == 'Signed');
/* Prüft nach jeder eigenen Änderung, ob ein Ziel erreicht ist. Was vom Abgleich oder aus einem anderen Fenster kommt,
   löst weder eine Feier noch ein Speichern aus. Sonst schaukeln sich zwei Geräte mit verschiedenem Stand endlos hoch. */
const war = {}; let zuletzt = 0;
const check = () => {
  if (!S.synced()) return; const n = signed(), G = C.goals, neu = S.own() != zuletzt;
  for (const [k, y, a, b] of [['sport', yv('sport') >= G.sport.Y, G.sport.Y, G.sport.n], ['bew', n >= C.contracts, n + ' / ' + C.contracts, G.bew.n + ', beide unterschrieben'], ['p1', n > 0, 'Signed', `Praktikum ${sig('a') ? 1 : 2} unterschrieben`]]) {
    const z = S.get('ziel:' + k); if (neu && y && !z) { S.put('ziel:' + k, { d: T }); if (war[k] === false && (k != 'p1' || n < C.contracts)) party(a, b, k == 'sport' ? '--sport' : '--bew') } else if (neu && !y && z) S.del('ziel:' + k);
    war[k] = y;
  }
  zuletzt = S.own();
};
let pt = 0, gedit = false;
const party = (a, b, c) => {
  if (RB.offen()) return;
  const f = $('#fest'), n = 96; f.style.setProperty('--c', `var(${c})`); f.innerHTML = `<svg viewBox="-300 -300 600 600" aria-hidden="true">${Array.from({ length: n }, (_, i) => { const t = i / n * 2 * Math.PI, r = 158, q = r + 44 + (i * 37 % 13) * 7, p = z => `${(z * Math.sin(t)).toFixed(1)},${(-z * Math.cos(t)).toFixed(1)}`; return `<path pathLength="1" style="--i:${i}" d="M${p(r)}L${p(q)}"/>` }).join('')}</svg><div><strong>${esc(a)}</strong><p>${esc(b)}</p><button class="b" data-a="fest">Weiter</button></div>`;
  f.dataset.a = 'fest'; f.hidden = false; f.querySelector('button').focus({ preventScroll: true }); clearTimeout(pt); pt = setTimeout(() => f.hidden = true, 9000);
};
const bday = y => y + C.born.slice(4), age = () => +T.slice(0, 4) - C.born.slice(0, 4) - (T < bday(T.slice(0, 4)) ? 1 : 0), left100 = () => dd(T, bday(+C.born.slice(0, 4) + C.life));
/* Spruch des Tages: Termin, fester Tag, Abschnitt, sonst die allgemeine Liste. Verschobene Termine ziehen die Sprüche mit. */
const at = x => { if (typeof x == 'string' && /^\d/.test(x)) return x; const [n, o] = [].concat(x), d = termine().find(q => q[0] == n); return d ? add(d[2], o || 0) : '' };
const special = (X, s) => {
  for (const [k, v] of Object.entries(X.on)) { const [n, o] = k.split('+'); if (at([n, +o || 0]) == s) return v }
  const f = X.days[s] || X.days[s.slice(5)]; if (f) return f;
  for (const b of X.blocks) { const a = at(b.a), e = at(b.b); if (!a || !e || s < a || s > e) continue; let i = b.to ? b.q.length - 1 - dd(s, e) : dd(a, s); if (b.alt) { if (i % 2) return ''; i /= 2 } return b.q[i]?.replace('{n}', b.to && dd(s, at(b.to))) || '' }
  return '';
};
let qd = [];
const quote = () => {
  const X = S.get('txt'); if (!X) return C.quotes?.[Math.abs(dd(Y0(), T)) % C.quotes.length]?.replace('{alter}', age()).replace('{tage}', left100()) || ''; const key = T + termine().map(d => d[2]) + !!fin('gmat'); if (qd[0] == key) return qd[1];
  let q = special(X, T); if (!q) { let n = 0; for (let s = Y0(); s < T; s = add(s, 1)) if (!special(X, s)) n++; q = X.any[n % X.any.length]; if (fin('gmat') && /gmat|quant/i.test(q)) q = X.any[(n + 1) % X.any.length] }
  qd = [key, q.replace('{age}', age()).replace('{left}', left100().toLocaleString('en-US')).replace('{y}', Math.max(0, dd(T, Y1())))]; return qd[1];
};
const easter = y => { const a = y % 19, b = y / 100 | 0, c = y % 100, d = (19 * a + b - (b >> 2) - ((b - ((b + 8) / 25 | 0) + 1) / 3 | 0) + 15) % 30, e = (32 + 2 * (b % 4) + 2 * (c >> 2) - d - c % 4) % 7, m = (a + 11 * d + 22 * e) / 451 | 0, n = d + e - 7 * m + 114; return `${y}-${P2(n / 31 | 0)}-${P2(n % 31 + 1)}` };
/* Anlass des Tages: bestimmt Farben und Schmuck */
const deco = () => { const m = T.slice(5), p = phase(T); return m == C.born.slice(5) ? 'bday' : m >= '12-12' && m <= '12-26' ? 'xmas' : m == '12-31' || m == '01-01' ? 'ny' : termine().some(d => d[2] == T) ? 'mile' : Math.abs(dd(easter(+T.slice(0, 4)), T) + .5) < 2 ? 'egg' : m >= '10-28' && m <= '10-31' ? 'hallo' : p.k == 'p2' ? 'rain' : p.geo[0] < 10 ? 'sea' : p.k == 'p3' && m < '12' ? 'fall' : '' };
const when = () => {
  const m = T.slice(5), n = (x, t) => `${x} ${x == 1 ? 'Tag' : 'Tage'} bis ${t}`, d = termine().filter(q => q[2] >= T && !(q[0] == 'GMAT' && fin('gmat'))).sort((a, b) => a[2].localeCompare(b[2]))[0];
  return m == C.born.slice(5) ? `Du wirst heute ${age()}` : m >= '12-24' && m <= '12-26' ? 'Frohe Weihnachten' : m >= '12-12' && m < '12-24' ? n(dd(T, T.slice(0, 4) + '-12-24'), 'Heiligabend') : T < Y0() ? n(dd(T, Y0()), C.year) : m == '01-01' ? 'Tag 1' : m == '12-31' ? 'Letzter Tag' : d ? d[2] == T ? 'Heute: ' + d[0] : n(dd(T, d[2]), d[0]) : n(dd(T, Y1()) + 1, C.year + 1);
};
const mk = v => { const m = v.match(/(\d+(?:[.,]\d+)?)\s*(min|h\b|std|stunde)/i), n = m ? parseFloat(m[1].replace(',', '.')) / (/min/i.test(m[2]) ? 60 : 1) : 1, k = /gmat|quant|verbal/i.test(v) ? 'gmat' : /bewerb/i.test(v) ? 'bew' : /gym|sport|laufen|joggen|workout/i.test(v) ? 'sport' : ''; return k ? { t: v, k, v: k == 'gmat' ? Math.min(16, n) : 1 } : { t: v } };
/* Termin verschieben: Phasen und Lernplan ziehen mit */
const moveDate = (i, s) => {
  if (!s || s < Y0() || s > Y1()) return false; const old = C.dates[i][2], P = C.phases.map(p => ({ ...p })), g = { ...C.gmat };
  P.forEach((p, j) => { if (j && p.a == old) { p.a = s; P[j - 1].b = add(s, -1) } else if (P[j + 1] && p.b == old) { p.b = s; P[j + 1].a = add(s, 1) } });
  if (P.some(p => p.a > p.b)) return false; if (g.b == add(old, -1)) { if (s <= add(g.pb, 1)) return false; g.b = add(s, -1) }
  S.put('cfg', { ...C, phases: P, gmat: g, dates: C.dates.map((x, j) => j == i ? [x[0], fd(s), s] : x) }); return true;
};
const twin = (w, o) => todos().find(t => !t.d && t.id != o?.id && t.t.toLowerCase() == w.toLowerCase());
const addTodo = x => S.put('todo:' + S.uid(), { ...x, c: Date.now() });

/* ---------- Bewerbungen: Felder und Auswahl ---------- */
const stages = ['Applied', 'Online Test', 'HireVue', '1st Interview', '2nd Interview', '3rd Interview'], outs = ['Pending', 'Ghosted', 'Rejected', 'Offer', 'Signed', 'Withdrawn'];
const mst = ['Planned', 'In Progress', 'Submitted', 'Interview'], mout = ['Pending', 'Accepted', 'Waitlist', 'Rejected', 'Withdrawn'];
const L = { fn: 'IB,M&A,PE,VC,Debt Advisory,Leveraged Finance,Corporate Finance,Corporate M&A,Private Credit,Restructuring,AM,TAS,Consulting,Strategy', type: 'Small Cap,Mid Market,Mid Cap,Large Cap,BB,EB,VC,Big 4,Private Bank,Large Corporation,Investment Management,Family Office', ch: 'E-Mail,Online,LinkedIn,Initiative', src: 'ChatGPT,Claude,Trackr,Research,Website,Ranking', lang: 'English,German', visa: 'Yes,No', io: 'Pending,Passed,Failed,No Interview', it: 'Teams,Zoom,Phone,In Person', land: 'Germany,England,Switzerland,Austria,The Netherlands,Luxembourg,France,Spain,Italy,Ireland,Belgium,Sweden,Norway,Singapore,China,United Arab Emirates,The Philippines,Malaysia,Thailand,Korea,Canada' };
const CITY = { Germany: 'Frankfurt,Berlin,Munich,Hamburg,Stuttgart,Cologne,Duesseldorf', England: 'London,Manchester', Switzerland: 'Zurich,Geneva,St. Gallen', Austria: 'Vienna', 'The Netherlands': 'Amsterdam,Utrecht,Eindhoven,Rotterdam', France: 'Paris', Spain: 'Madrid,Barcelona', Italy: 'Milan', Ireland: 'Dublin', Belgium: 'Brussels,Antwerp', Sweden: 'Stockholm', Norway: 'Oslo', Luxembourg: 'Luxembourg', Singapore: 'Singapore', China: 'Hong Kong,Beijing,Shanghai', 'United Arab Emirates': 'Dubai,Abu Dhabi', 'The Philippines': 'Manila,Makati City', Malaysia: 'Kuala Lumpur', Thailand: 'Bangkok', Korea: 'Seoul', Canada: 'Vancouver,Toronto' };
const landOf = c => Object.keys(CITY).find(l => CITY[l].toLowerCase().split(',').includes(c.trim().toLowerCase())) || ''; L.city = Object.values(CITY).join(',');
/* Felder: Schlüssel, Name, Auswahl, d = Datum */
const IV = n => [['i' + n + 'd', 'Date', '', 'd'], ['i' + n + 't', 'Type', 'it'], ['i' + n + 'p', 'Interviewer'], ['i' + n + 'o', 'Outcome', 'io']];
const FI = [['co', 'Company'], ['fn', 'Function', 'fn'], ['type', 'Type', 'type'], ['id_', 'ID'], ['land', 'Country', 'land'], ['city', 'City', 'city'], ['date', 'Date', '', 'd'], ['ch', 'Channel', 'ch'], ['src', 'Source', 'src'], ['lang', 'Language', 'lang'], ['who', 'Contact Person'], ['visa', 'Visa', 'visa'], ['term', 'Term'], ['note', 'Notes']];
const FM = [['co', 'University'], ['prog', 'Program'], ['land', 'Country', 'land'], ['city', 'City', 'city'], ['dl', 'Deadline', '', 'd'], ['date', 'Applied', '', 'd'], ['start', 'Start'], ['lang', 'Language', 'lang'], ['gmat', 'GMAT'], ['test', 'English Test'], ['fee', 'Tuition'], ['who', 'Contact Person'], ['note', 'Notes']];
const addApp = x => { const id = 'app:' + S.uid(); S.put(id, { stage: 0, out: 'Pending', last: T, lang: 'English', c: Date.now(), ...x }); return id };

/* ---------- Bausteine ---------- */
const say = (t, f) => { undo = f || null; const m = $('#msg'); m.textContent = t; if (f) { const b = document.createElement('button'); b.textContent = 'Rückgängig'; b.dataset.a = 'undo'; m.append(b) } m.hidden = false; clearTimeout(mt); mt = setTimeout(() => m.hidden = true, f ? 6000 : 2600) };
const HC = { gmat: 'var(--hg)', sport: 'var(--hs)', bew: 'var(--hb)' }, cv = k => NAME[k] ? `var(--${k})` : 'var(--ink)', col = k => valid(k) ? `--c:${cv(k)}` : '', pc = k => /^p[0-3]$/.test(k) ? `var(--${k})` : 'var(--p0)';
const ICON = { heute: '<circle cx="12" cy="12" r="8.5"/><path d="M8.3 12.3l2.6 2.5 4.9-5.4"/>', ziele: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.3"/><circle cx="12" cy="12" r=".6"/>', bewerbungen: '<rect x="3.5" y="7.5" width="17" height="12" rx="3"/><path d="M9 7.5V6a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v1.5M3.5 12.5h17"/>', geld: '<path d="M5 19v-5M10 19V9M15 19v-7M20 19V5"/>', jahr: '<rect x="4" y="5" width="16" height="15" rx="3.5"/><path d="M4 10h16M8.5 3v3.5M15.5 3v3.5"/>' };
/* Gefüllt für den aktiven Bereich, so wie iOS es macht */
const VOLL = { heute: '<circle class="v" cx="12" cy="12" r="9.4"/><path class="a" d="M8.1 12.3l2.7 2.6 5.1-5.6"/>', ziele: '<circle class="v" cx="12" cy="12" r="9.4"/><circle class="a" cx="12" cy="12" r="5.1"/><circle class="w" cx="12" cy="12" r="1.9"/>', bewerbungen: '<path d="M9 7.5V6a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v1.5"/><rect class="v" x="2.6" y="6.8" width="18.8" height="13.6" rx="3.6"/><path class="a" d="M2.6 12.6h18.8"/>', geld: '<path stroke-width="3.4" d="M5 18.6v-4M10 18.6V9.4M15 18.6v-6M20 18.6V5.4"/>', jahr: '<rect class="v" x="3.1" y="4.3" width="17.8" height="16.6" rx="4.2"/><path d="M8.5 2.9v3M15.5 2.9v3"/><path class="a" d="M3.1 10h17.8"/>' };
const chk = '<i><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8.5l3.3 3.2L13 4.8" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg></i>';
/* Tagesstand als Ring aus Strichen, wie im Widget. Bis 75 Prozent ist die Spur heller, danach zarter. */
const ringe = p => `<div class="hr n" role="img" aria-label="${p} Prozent, gewonnen ab 75"><svg viewBox="0 0 100 100" aria-hidden="true">${Array.from({ length: 40 }, (_, i) => { const a = i / 20 * Math.PI - Math.PI / 2, q = r => `${(50 + r * Math.cos(a)).toFixed(1)} ${(50 + r * Math.sin(a)).toFixed(1)}`; return `<path class="${i < Math.round(p * .4) ? 'y' : i >= 30 ? 'z' : ''}" d="M${q(36)}L${q(47)}"/>` }).join('')}</svg><b>${p}%</b></div>`;
const sk = (p, n, c, soll, l = '', ab = 1) => `<div class="sk" style="${c ? `--c:${c}` : ''}" role="img" aria-label="${l || Math.round(p * 100) + ' Prozent'}">${Array.from({ length: n }, (_, i) => `<i class="${i < Math.round(p * n) || (!i && p > 0) ? 'y' : ''} ${soll > 0 && i == Math.min(n - 1, Math.round(soll * n)) ? 'k' : ''} ${i >= Math.round(ab * n) ? 'z' : ''}"></i>`).join('')}</div>`;
const units = (v, z, c) => { const n = Math.min(168, Math.max(z, Math.ceil(v))), i = f => Array.from({ length: n }, (_, i) => `<i class="${i >= z ? 'x' : v >= i + 1 ? 'y' : v > i ? 'half' : ''}"></i>`).join(''); return z <= 10 && n <= 20 ? `<div class="seg" style="--c:${c}" role="img" aria-label="${num(v)} von ${num(z)}">${i()}</div>` : `<div class="sk" style="--c:${c};--h:52px;--b:${n < 22 ? 7 : n < 45 ? innerWidth < 700 ? 4 : 5 : 2}px" role="img" aria-label="${num(v)} von ${num(z)}">${i()}</div>` };
/* Datumsfeld: der Text kommt von uns, das Feld des Geräts liegt unsichtbar darüber. So sieht es überall gleich aus und ragt nie heraus. */
const dtext = v => v ? fd(v, { day: 'numeric', month: 'short', year: 'numeric' }) : 'Datum';
const dfeld = (v, x, l) => `<span class="f df ${v ? '' : 'leer'}"><span aria-hidden="true">${dtext(v)}</span><input type="date" value="${v || ''}" ${x} aria-label="${l}"></span>`;
/* Zahlenfeld so breit wie die Zahl */
const zb = v => `style="width:${(String(v).length * .6 + .3).toFixed(2)}em"`;
const field = (id, n, l, x = '') => `<input class="f" id="${id}" data-keep aria-label="${n}" placeholder="${n}" ${l ? `list="l-${l}"` : ''} autocomplete="off" ${x}>`;

/* ---------- Heute ---------- */
function heute() {
  const f = frog(), s = score(), left = 7 - wd(), l = list(), H = day(T).h, N = next(), rows = plan1 ? N : l.filter(t => t.id != f?.id).sort((a, b) => !!a.d - !!b.d);
  const row = t => `<div class="t ${t.d ? 'done' : ''}" style="${col(t.k)}"><button class="ck" role="checkbox" aria-checked="${!!t.d}" aria-label="${esc(t.t)} abhaken" data-a="td" data-i="${t.id}">${chk}</button>${open == t.id ? `<input class="f ed" data-c="tt" data-i="${t.id}" value="${esc(t.t)}" aria-label="To-do ändern" autocomplete="off" enterkeyhint="done">` : `<button class="tx" aria-expanded="false" data-a="open" data-i="${t.id}">${esc(t.t)}</button><small>${t.f > T ? 'Frog' : NAME[t.k] || ''}</small>`}
  ${open == t.id ? `<div class="ac">${t.d ? '' : `<button class="b" data-a="move" data-i="${t.id}">${plan1 ? 'Auf heute' : 'Auf morgen'}</button>`}<button class="b" data-a="del" data-i="${t.id}">Löschen</button></div>` : ''}</div>`;
  const sug = goals().filter(k => wv(k) < target(k) && !l.some(t => t.k == k && !t.d)).map(k => { const r = target(k) - wv(k), v = k == 'gmat' ? Math.min(16, Math.ceil(r / left * 2) / 2) : k == 'bew' ? Math.ceil(r / left) : 1; return { k, v, t: k == 'gmat' ? num(v) + ' h GMAT' : k == 'bew' ? v + (v == 1 ? ' Bewerbung' : ' Bewerbungen') : nameOf(k) } });
  const W = [...Array(7)].map((_, i) => add(mon(), i));
  return `${deco() == 'bday' ? `<div class="cake" role="img" aria-label="${age()} Kerzen">${'<i></i>'.repeat(age())}</div>` : deco() == 'egg' ? '<div class="eggs" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div>' : ''}<section class="hero" style="--hc:${HC[f?.k] || 'var(--hn)'}"><div>${f ? `<button class="ck" role="checkbox" aria-checked="${!!f.d}" aria-label="${esc(f.t)} abhaken" data-a="td" data-i="${f.id}">${chk}</button><div><small>${s.won ? 'Tag gewonnen' : 'Eat the frog'}</small><button class="ft ${f.d ? 'done' : ''}" data-a="setf" data-k="fr0" title="Frog ändern">${esc(f.t)}</button></div>` : `<button class="ck" aria-label="Frog eintragen" data-a="setf" data-k="fr0"><i><svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="M12 6v12M6 12h12"/></svg></i></button><div><small>${s.won ? 'Tag gewonnen' : 'Eat the frog'}</small><button class="ft" data-a="setf" data-k="fr0">Frog festlegen</button></div>`}${ringe(s.p)}<div class="fs"><div class="big n">${s.p}<small>%</small></div></div>${sk(s.p / 100, innerWidth < 700 ? 46 : 100, '#fff', 0, s.p + ' Prozent, gewonnen ab 75', .75)}</div></section>
  ${RB.neu() ? `<button class="p rk" data-a="r-open" data-k="${RB.neu()}"><i></i><i></i><i></i><i></i><i></i><b>${RB.titel(RB.neu())}</b><span>Ansehen</span></button>` : ''}<div class="home"><section class="p"><div class="hd"><h2>To-dos</h2><div class="tg"><button data-a="tag" data-k="0" aria-pressed="${!plan1}">Heute</button><button data-a="tag" data-k="1" aria-pressed="${plan1}">Morgen</button></div></div>
  ${rows.map(row).join('')}
  <form class="add" id="ft">${field('nt', plan1 ? 'To-do für morgen' : 'Neues To-do')}<button class="go pl" aria-label="Hinzufügen">+</button></form>
  ${(sug.length || G.fix()) && !plan1 ? `<div class="sg">${G.fix() ? `<button class="b" style="--c:var(--p3)" data-a="view" data-k="geld">Fixkosten ${G.fix()}</button>` : ''}${sug.map(s => `<button class="b" style="${col(s.k)}" data-a="sug" data-s="${esc(JSON.stringify(s))}">${esc(s.t)}</button>`).join('')}</div>` : ''}</section>
  <section class="p"><div class="hd"><h2>Diese Woche</h2><span class="m">${left == 1 ? 'letzter Tag' : `noch ${left} Tage`}</span></div>${goals().map(k => { const z = target(k), v = wv(k), b = k == 'bew', n = esc(nameOf(k)); return `<div class="g"><div class="${isOwn(k) ? 'ow' : ''}"><h3>${n}${v > z ? `<em>+${num(v - z)}</em>` : ''}</h3><div class="ct">${b ? '' : `<button data-a="sub" data-k="${k}" aria-label="${n} eins weniger" ${v <= 0 ? 'disabled' : ''}>−</button>`}<label class="n"><input inputmode="decimal" id="v-${k}" data-c="val" data-k="${k}" value="${num(v)}" ${zb(num(v))} aria-label="${n} diese Woche" autocomplete="off" ${b ? 'readonly tabindex="-1"' : ''}>/ ${num(z)}${k == 'gmat' ? ' h' : ''}</label><button class="pls" data-a="add" data-k="${k}" aria-label="${n} ${b ? 'eintragen' : 'eins mehr'}">+</button></div></div>${units(v, z, cv(k))}${b && quick ? `<form class="add" id="fq">${field('qc', 'Firma')}<button class="go pl" aria-label="Eintragen">+</button></form>` : ''}</div>` }).join('') || '<button class="b" data-a="view" data-k="ziele">Wochenziele festlegen</button>'}</section></div>
  <section class="p"><div class="hd"><h2>Routinen</h2></div><div class="hb">${C.habits.map((n, h) => `<div class="h"><p>${esc(n)}</p>${['M', 'D', 'M', 'D', 'F', 'S', 'S'].map((x, i) => `<span class="${i == wd() ? 'on' : ''}">${x}</span>`).join('')}${W.map((s, i) => { const y = s == T ? h ? H[h] : f?.d : day(s).h[h]; return s > T ? '<div><i></i></div>' : `<button class="${s == T ? 'now' : ''}" role="checkbox" aria-checked="${!!y}" aria-label="${esc(n)}, ${fd(s)}" data-a="hab" data-h="${h}" data-i="${s}"><i></i></button>` }).join('')}</div>`).join('')}</div></section>
  <div class="g3">${['gmat', 'sport', 'bew'].map(k => { const g = C.goals[k], v = yv(k), Y = soll(k), kurz = fin(k) && v < Y; return `<section class="p"><div class="hd"><h3>${esc(g.n)}</h3><span class="${fin(k) ? 'ok' : 'm'}">${fin(k) ? chk : ''}${plan(k)}</span></div><div class="big n">${num(v)}<small>${kurz ? k == 'gmat' ? 'Stunden' : 'Bewerbungen' : `/ ${Y}${k == 'gmat' ? ' h' : ''}`}</small></div>${sk(voll(k), 40, `var(--${k})`, k == 'bew' || fin(k) ? null : pace(k) / Y, kurz ? 'Ziel erreicht' : `${num(v)} von ${Y}`)}</section>` }).join('')}</div>`;
}

/* ---------- Ziele ---------- */
function ziele() {
  const N = innerWidth < 700 ? 40 : 60, X = S.all('test:').sort((a, b) => a.c - b.c).at(-1), Z = S.get('ziel:gmat'), G = C.goals, row = (h, v, u, s, l) => `<section class="p zr"><div><h2>${esc(h)}</h2><div class="big n ${v == 'Offen' ? 'off' : ''}">${v}<small>${u}</small></div></div><div>${s}<div class="ln">${l}</div></div></section>`;
  const done = k => fin(k) ? `<span class="ok">${chk}${k == 'gmat' && fin(k).v < C.gmat.to ? 'Abgeschlossen' : 'Geschafft'} am ${fd(fin(k).d)}</span>` : '';
  const f = frog(), m = tomorrow();
  return `<div class="set"><section class="p"><h2>Eat the frog</h2><label class="l" for="fr0">Heute</label><input class="f" id="fr0" data-c="fr0" value="${esc(f?.t || '')}" placeholder="Das Unangenehmste zuerst" autocomplete="off" enterkeyhint="done"><label class="l" for="fr1">Morgen</label><input class="f" id="fr1" data-c="fr1" value="${esc(m?.t || '')}" placeholder="Frog für morgen" autocomplete="off" enterkeyhint="done"></section>
  <section class="p"><h2>Wochenziele</h2>${[...base(), ...ownKeys()].map(k => { const z = target(k), o = isOwn(k), n = esc(nameOf(k)); return `<div class="zs ${o ? 'ow' : ''}"><h3>${n}</h3><div class="ct">${o ? `<button style="background:none;width:34px" data-a="odel" data-k="${k}" aria-label="${n} löschen" title="Löschen">×</button>` : ''}<button data-a="zsub" data-k="${k}" aria-label="Wochenziel ${n} senken" ${z <= (o ? 1 : 0) ? 'disabled' : ''}>−</button><label class="n"><input inputmode="numeric" id="z-${k}" data-c="z" data-k="${k}" value="${num(z)}" ${zb(num(z))} aria-label="Wochenziel ${n}" autocomplete="off">${k == 'gmat' ? ' h' : ''}</label><button class="pls" data-a="zadd" data-k="${k}" aria-label="Wochenziel ${n} erhöhen">+</button></div></div>` }).join('')}
  <form class="own" id="fo">${field('on', 'Eigenes Ziel')}${field('oz', '1 Mal', '', 'inputmode="numeric"')}<button class="go pl" aria-label="Wochenziel hinzufügen">+</button></form></section></div>`
  + row('GMAT-Stunden', num(yv('gmat')), fin('gmat') && yv('gmat') < soll('gmat') ? 'Stunden' : 'von ' + soll('gmat'), sk(voll('gmat'), N, 'var(--gmat)', fin('gmat') ? null : pace('gmat') / soll('gmat')), `<span>${plan('gmat')}</span>`)
  + (() => { const v = Z ? Z.v : X?.v, neu = !Z || gedit; return row('GMAT-Score', v || 'Offen', `${v && !Z ? 'im Probetest, Ziel' : v ? 'von' : 'Ziel'} ${C.gmat.to}`, v ? sk(Z?.f ? 1 : Math.max(.02, Math.min(1, (v - C.gmat.from) / (C.gmat.to - C.gmat.from))), N, 'var(--gmat)') : '', neu ? `<form id="fg">${field('gs', 'Dein Score', '', 'inputmode="numeric"')}${Z?.f ? '' : '<button class="b" data-k="probe">Probetest</button>'}<button class="go">${Z ? 'Speichern' : 'Abschließen'}</button></form>` : Z.f ? `${done('gmat')}<button class="b" data-a="gdel">Ändern</button>` : `<span>${C.gmat.to - Z.v} Punkte fehlen</span><div class="ac"><button class="b" data-a="gdel">Neuer Versuch</button><button class="b" data-a="gfin">Abschließen</button></div>`) })()
  + row(G.sport.n, num(yv('sport')), 'von ' + G.sport.Y, sk(voll('sport'), N, 'var(--sport)', fin('sport') ? null : pace('sport') / G.sport.Y), done('sport') || `<span>${plan('sport')}</span>`)
  + row(G.bew.n, yv('bew'), fin('bew') && yv('bew') < soll('bew') ? 'Bewerbungen' : 'von ' + soll('bew'), sk(voll('bew'), N, 'var(--bew)'), done('bew') || `<span>${plan('bew')}</span>`)
  + `<div class="dd">${C.dates.map(([n, , d], i) => { const x = dd(T, d); return n == 'GMAT' && fin('gmat') && x > 0 ? '' : `<section class="p ${x < 0 ? 'ov' : ''}"><div class="big n">${Math.max(0, x)}</div><h3>${esc(n)}<small>${x > 0 ? `in ${x} ${x == 1 ? 'Tag' : 'Tagen'}` : x ? 'vorbei' : 'heute'}</small></h3>${dfeld(d, `data-c="dat" data-i="${i}"`, `Datum ${esc(n)}`)}</section>` }).join('')}</div>`;
}

/* ---------- Jahr ---------- */
function jahr() {
  const M = ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'], n = Math.max(0, Math.min(YL(), doy() - 1)), V = {};
  for (const d of days(Y0(), Y1())) if (d.q) V[d.day] = Math.round(d.p / d.q * 100);
  const won = Object.entries(V).filter(([s, v]) => s < T && v >= 75).length;
  const cell = (m, d) => { const s = `${C.year}-${P2(m)}-${P2(d)}`; if (iso(D(s)) != s) return '<u></u>'; const v = V[s], past = s < T && v != null, k = termine().find(q => q[2] == s); return `<i style="--c:${pc(phase(s).k)};${past ? `--v:${v >= 75 ? v : Math.max(24, v * .6)}%` : ''}" class="${past ? 'v' : s == T ? 'now' : ''} ${k ? 'k' : ''} ${s == nd ? 'sel' : ''}" ${s <= T ? `data-a="nd" data-i="${s}"` : ''} title="${fd(s)}${v != null ? ': ' + v + ' %' : ''}${k ? ': ' + esc(k[0]) : ''}"></i>` };
  let sun = 0, we = 0; for (let x = T < Y0() ? Y0() : T; x <= Y1(); x = add(x, 1)) if (wd(x) == 6) sun++;
  const nx = termine().filter(q => q[2] > T).sort((a, b) => a[2].localeCompare(b[2]))[0]; if (nx) for (let x = T; x < nx[2]; x = add(x, 1)) if (wd(x) == 5) we++;
  const leg = [...new Map(C.phases.map(p => [p.k, p.n]))];
  return `<section class="p"><div class="hd"><h2>${n ? `${won} von ${n} ${n == 1 ? 'Tag' : 'Tagen'} gewonnen` : doy() < 1 ? `Start in ${1 - doy()} ${doy() == 0 ? 'Tag' : 'Tagen'}` : 'Tag 1'}</h2></div><div class="mos" role="img" aria-label="${won} von ${n} Tagen gewonnen">${M.map((a, m) => `<span>${a}</span>${Array.from({ length: 31 }, (_, d) => cell(m + 1, d + 1)).join('')}`).join('')}</div><div class="leg">${leg.map(([k, a]) => `<span><i style="--c:${pc(k)}"></i>${esc(a)}</span>`).join('')}</div></section>
  ${T > Y0() ? past() : ''}
  ${RB.liste().length ? `<section class="p rq"><h2>Rückblick</h2><div class="hp">${RB.liste().map(k => `<button class="b" data-a="r-open" data-k="${k}">${k.length == 4 ? k : fd(k + '-01', { month: 'long' })}</button>`).join('')}</div></section>` : ''}
  <div class="four">${[[sun, 'Sonntage in ' + C.year], nx ? [we, 'Wochenenden bis ' + nx[0]] : null, [left100().toLocaleString('de-DE'), 'Tage bis ' + C.life]].filter(Boolean).map(([a, b]) => `<section class="p"><div class="big n">${a}</div><span class="m">${esc(b)}</span></section>`).join('')}</div>
  <section class="p zr"><div><h2>Leben</h2><div class="big n">${age()}<small>von ${C.life} Jahren</small></div></div><div>${sk(age() / C.life, innerWidth < 700 ? 50 : 100, 'var(--p2)')}</div></section>`;
}

/* Früheren Tag nachtragen */
function past() {
  const s = nd && nd <= T ? nd : add(T, -1), h = day(s).h;
  return `<section class="p nt"><div class="hd"><h2>Nachtragen</h2><div class="ct"><button data-a="nd" data-i="${add(s, -1)}" aria-label="Tag davor" ${s <= Y0() ? 'disabled' : ''}><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14.5 5.5 8 12l6.5 6.5"/></svg></button><span>${s == T ? 'Heute' : s == add(T, -1) ? 'Gestern' : fd(s, { weekday: 'short', day: 'numeric', month: 'long' })}</span><button data-a="nd" data-i="${add(s, 1)}" aria-label="Tag danach" ${s >= T ? 'disabled' : ''}><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9.5 5.5 16 12l-6.5 6.5"/></svg></button></div></div>
  <div class="nr">${['gmat', 'sport'].filter(k => k == 'sport' || !fin(k) || s <= fin(k).d).map(k => { const v = sum(k, s, s), z = num(v); return `<div class="nk"><h3>${NAME[k]}</h3><div class="ct"><button data-a="dsub" data-k="${k}" data-i="${s}" aria-label="${NAME[k]} weniger" ${v <= 0 ? 'disabled' : ''}>−</button><label class="n"><input inputmode="decimal" data-c="dv" data-k="${k}" data-i="${s}" value="${z}" ${zb(z)} aria-label="${NAME[k]}, ${fd(s)}" autocomplete="off">${k == 'gmat' ? 'h' : ''}</label><button data-a="dadd" data-k="${k}" data-i="${s}" aria-label="${NAME[k]} mehr">+</button></div></div>` }).join('')}
  ${C.habits.map((n, j) => `<button class="nk" role="checkbox" aria-checked="${!!(s == T && !j ? frog()?.d : h[j])}" data-a="hab" data-h="${j}" data-i="${s}"><span>${esc(n)}</span>${chk}</button>`).join('')}</div></section>`;
}

/* ---------- Bewerbungen ---------- */
function bewerbungen() {
  const m = tab == 'm', r = apps(tab), w = r.filter(x => outc(x) == 'Pending').length, FF = m ? FM : FI, ST = m ? mst : stages, O = m ? mout : outs;
  const fld = (x, [k, n, l, d], c = '') => `<label class="${c}">${n}${d ? dfeld(x[k], `id="d-${k}" data-c="fld" data-f="${k}" data-i="${x.id}"`, n) : `<input class="f" id="d-${k}" data-c="fld" data-f="${k}" data-i="${x.id}" value="${esc(x[k] || '')}" autocomplete="off" ${l ? `list="l-${l}"` : ''}>`}</label>`;
  const cols = m ? [['prog', 'Program'], ['land', 'Country'], ['city', 'City'], ['dl', 'Deadline', sd], ['start', 'Start', 0, 'hx'], ['gmat', 'GMAT', 0, 'hx']] : [['fn', 'Function'], ['type', 'Type', 0, 'hx'], ['land', 'Country'], ['city', 'City'], ['date', 'Date', sd], ['ch', 'Channel', 0, 'hx'], ['term', 'Term', 0, 'hx']];
  const kd = s => s && fd(s, { day: 'numeric', month: 'short' }), zeilen = x => m ? [[x.prog, x.city || x.land], [x.dl && 'Deadline ' + kd(x.dl)]] : [[x.fn, x.land, x.city], [kd(x.date), x.ch, x.term?.replace(/ /g, '\u00a0')]];
  const val = (x, c) => c[2] ? c[2](x[c[0]]) : x[c[0]] || '';
  return `<section class="p"><div class="tb"><div class="tg">${[['a', 'Praktikum 1'], ['b', 'Praktikum 2'], ['m', 'Master']].map(([k, n]) => `<button data-a="tab" data-k="${k}" aria-pressed="${k == tab}">${n}</button>`).join('')}</div></div>
  <form class="nw" id="fn">${m ? field('c-co', 'University') + field('c-prog', 'Program') + field('c-city', 'City', 'city') + '<button class="go">Eintragen</button>' : field('c-co', 'Company') + field('c-fn', 'Function', 'fn') + field('c-type', 'Type', 'type') + field('c-city', 'City', 'city') + field('c-land', 'Country', 'land') + field('c-ch', 'Channel', 'ch') + field('c-term', 'Term') + '<button class="go">Eintragen</button>'}</form>
  ${r.length ? `<div class="su">${field('find', 'Suchen', '', 'type="search"')}<span class="m">${r.length} gesamt, ${w} offen</span></div><table><thead><tr><th scope="col">Outcome</th><th scope="col">Last stage</th><th scope="col">${FF[0][1]}</th>${cols.map(c => `<th scope="col" class="${c[3] || ''}">${c[1]}</th>`).join('')}<th></th></tr></thead><tbody>${r.map(x => { const o = outc(x), q = 30 - dd(x.last, T); return `<tr data-r="${esc(FF.map(([k]) => x[k] || '').concat(o, ST[x.stage]).join(' ').toLowerCase())}"><td><select class="${o}" data-c="out" data-i="${x.id}" aria-label="Outcome ${esc(x.co)}">${O.map(y => `<option ${y == o ? 'selected' : ''}>${y}</option>`).join('')}</select></td><td><select data-c="stage" data-i="${x.id}" aria-label="Last stage ${esc(x.co)}">${ST.map((y, j) => `<option value="${j}" ${j == x.stage ? 'selected' : ''}>${y}</option>`).join('')}</select></td><td class="co"><button class="cn" data-a="det" data-i="${x.id}" aria-expanded="${det == x.id}">${esc(x.co)}</button><small class="hs2">${zeilen(x).map(z => esc(z.filter(Boolean).join(', '))).filter(Boolean).join('<br>')}</small></td>${cols.map(c => `<td class="hs ${c[3] || ''} ${['type', 'land', 'city', 'dl', 'date', 'term', 'start'].includes(c[0]) ? 'nb' : ''}">${esc(val(x, c))}</td>`).join('')}<td class="mo"><button class="m" data-a="det" data-i="${x.id}" aria-label="Alle Angaben zu ${esc(x.co)}">${det == x.id ? '−' : '+'}</button></td></tr>${det == x.id ? `<tr class="tr2"><td colspan="${cols.length + 4}"><div class="det">${FF.map(f => fld(x, f, f[0] == 'note' ? m ? 'wd' : 'n3' : '')).join('')}${(m ? [1] : [1, 2, 3]).map(n => `<div class="iv">${m ? '' : n + '. '}Interview</div>${IV(n).map(f => fld(x, f)).join('')}`).join('')}${!m && o == 'Pending' ? `<p class="m wd">Wird in ${q} ${q == 1 ? 'Tag' : 'Tagen'} Ghosted, wenn sich nichts bewegt.</p>` : ''}<button class="b" data-a="rdel" data-i="${x.id}">Löschen</button></div></td></tr>` : ''}` }).join('')}</tbody></table>` : '<p class="m" style="padding-block:14px 6px">Noch keine Bewerbung.</p>'}
  ${Object.entries(L).map(([k, v]) => `<datalist id="l-${k}">${v.split(',').map(o => `<option value="${esc(o)}">`).join('')}</datalist>`).join('')}</section>`;
}
const filter = () => { const v = $('#find')?.value.trim().toLowerCase() || ''; document.querySelectorAll('[data-r]').forEach(x => { x.hidden = !x.dataset.r.includes(v); if (x.nextElementSibling?.classList.contains('tr2')) x.nextElementSibling.hidden = x.hidden }) };

/* ---------- Konto, Anmelden, Start ---------- */
const pick = '<input type="file" id="file" accept=".json,application/json" hidden>';
function konto() {
  const s = S.status(), n = s.dirty, at = s.ok ? new Date(s.ok).toLocaleString('de-DE', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }) : 'noch nie';
  if (s.state == 'auth') return `<form class="gate" id="fl">${loginForm}<p class="m">Deine Einträge sind auf diesem Gerät sicher und werden nach dem Anmelden abgeglichen.</p></form>`;
  return `<div class="ko"><section class="p"><h2>Abgleich</h2><p>Zuletzt: ${at}${n ? `<br>${n} ${n == 1 ? 'Änderung wartet' : 'Änderungen warten'}` : ''}</p><button class="b" data-a="sync">Jetzt abgleichen</button></section>
  <section class="p"><h2>Hell und dunkel</h2><div class="tg">${[['auto', 'Nach Sonne'], ['light', 'Hell'], ['dark', 'Dunkel']].map(([k, l]) => `<button data-a="theme" data-k="${k}" aria-pressed="${theme == k}">${l}</button>`).join('')}</div></section>
  <section class="p"><h2>Sicherung</h2><p class="m">Dein Stand wird jeden Tag von selbst gesichert.${S.gesichert() ? ` Zuletzt am ${fd(S.gesichert())}.` : ''}</p>${alt ? `<div class="bk"><select id="bk" aria-label="Stand">${alt.map(x => `<option value="${x}">${fd(x.slice(0, 10), { day: 'numeric', month: 'long', year: 'numeric' })}${x.length > 10 ? `, ${x.slice(11, 13)}:${x.slice(13, 15)}` : ''}</option>`).join('')}</select><button class="go" data-a="bk">Holen</button></div>` : '<button class="b" data-a="bks">Früheren Stand holen</button>'}<button class="b" data-a="exp">Als Datei speichern</button><button class="b" data-a="file">Datei laden</button>${pick}</section>
  <section class="p"><h2>iPhone-Widget</h2><p class="m">Code kopieren, in der App Scriptable als neues Skript einfügen, einmal starten und anmelden.</p><button class="b" data-a="wid">Widget-Code kopieren</button></section>
  <section class="p"><h2>Konto</h2><p class="m">${esc(s.email)}</p><button class="b" data-a="out">${sure == 'out' ? 'Ja, abmelden' : 'Abmelden'}</button></section></div>`;
}
const loginForm = `<h2>Anmelden</h2><input class="f" id="em" type="email" autocomplete="username" placeholder="E-Mail" aria-label="E-Mail" required><input class="f" id="pw" type="password" autocomplete="current-password" placeholder="Passwort" aria-label="Passwort" required><button class="go" id="lg">Anmelden</button><p class="err" id="er" role="alert"></p>`;
const gate = () => !S.configured() ? '<div class="gate"><h2>Noch nicht verbunden</h2><p>In config.js fehlen Adresse und Schlüssel der Datenbank.</p></div>'
  : !S.loggedIn() ? `<form class="gate" id="fl">${loginForm}</form>`
  : !S.synced() ? '<div class="gate"><h2>Daten werden geladen</h2><button class="b" data-a="sync">Erneut versuchen</button></div>'
  : `<div class="gate"><h2>Startdatei laden</h2><p>Deine Ziele, Termine und Sprüche kommen aus der Datei start.json.</p><button class="go" data-a="file">Datei wählen</button>${pick}</div>`;

const G = geld({ S, dfeld, esc, say, chk, add, dd, D, fd, T: () => T, C: () => C, draw: (f, still) => still ? view == 'geld' && refresh() : draw(f) });
const RB = rueck({ S, esc, D, fd, add, dd, num, chk, T: () => T, C: () => C, days, todos, apps, fin, soll, yv, sum, pace, signed, pc, G });

/* ---------- Zeichnen ---------- */
/* Schmuck nur aus Strichen und Licht: Lichterkette im Advent, Strahlen an großen Tagen */
function dress(d) {
  const r = document.documentElement, W = innerWidth, key = d + W; r.dataset.deco = d; if (dress.k == key) return; dress.k = key;
  const n = Math.max(3, Math.round(W / 190)), w = W / n; let s = '';
  if (d == 'xmas') s = Array.from({ length: n }, (_, i) => `<path d="M${i * w} 2Q${(i + .5) * w} 38 ${(i + 1) * w} 2"/>` + [.12, .31, .5, .69, .88].map((t, j) => `<circle style="animation-delay:${-((i * 5 + j) * 1.7 % 6)}s" cx="${(i + t) * w}" cy="${(2 + 72 * t * (1 - t) + 4).toFixed(1)}" r="3.2"/>`).join('')).join('');
  if (d == 'hallo') { const R = Math.min(W * .62, 400), A = i => (90 + i * 90 / 7) * Math.PI / 180, p = (i, r) => `${(W + r * Math.cos(A(i))).toFixed(1)} ${(r * Math.sin(A(i))).toFixed(1)}`; s = Array.from({ length: 8 }, (_, i) => `<path d="M${W} 0L${p(i, R)}"/>`).join('') + [.2, .36, .54, .74, .94].map(q => `<path d="M${p(0, R * q)}${Array.from({ length: 7 }, (_, i) => `Q${p(i + .5, R * q * .86)} ${p(i + 1, R * q)}`).join('')}"/>`).join('') }
  if (d == 'ny' || d == 'mile') s = Array.from({ length: 72 }, (_, i) => { const a = i / 36 * Math.PI, q = i * 29 % 11, R = Math.min(W * .5, 430) * (.62 + q * .035), p = z => `${(W * .8 + z * Math.cos(a)).toFixed(1)},${(150 + z * Math.sin(a)).toFixed(1)}`; return `<path d="M${p(R * .42)}L${p(R)}"/>` }).join('');
  $('#deco').innerHTML = s && `<svg width="${W}" height="620" aria-hidden="true">${s}</svg>`;
}
const typing = () => document.activeElement?.matches?.('input:not([type=file]),select');
function draw(focus) {
  clearTimeout(dt); pending = false; C = S.loggedIn() ? S.get('cfg') : null; document.body.classList.toggle('nologin', !C); light();
  if (!C) { $('#dt').textContent = '2027'; $('#cx').textContent = ''; dress(''); $('#app').innerHTML = gate(); return }
  const keep = [...document.querySelectorAll('[data-keep]')].filter(e => e.value || e.matches('select')).map(e => [e.id, e.value]);
  $('#dt').textContent = fd(T, { weekday: innerWidth < 900 ? 'short' : 'long', day: 'numeric', month: 'long' }).replace(/^(..)\.?,/, '$1.'); $('#cx').textContent = when(); dress(deco());
  document.querySelectorAll('.nv').forEach(n => n.innerHTML = [['heute', 'Heute'], ['ziele', 'Ziele'], ['bewerbungen', 'Bewerbungen'], ['geld', 'Geld'], ['jahr', 'Jahr']].map(([k, l]) => `<button data-a="view" data-k="${k}" ${k == view ? 'aria-current="page"' : ''}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${(k == view ? VOLL : ICON)[k]}</svg><span>${l}</span></button>`).join(''));
  $('#app').innerHTML = { heute, ziele, bewerbungen, jahr, konto, geld: G.view }[view]();
  for (const [id, v] of keep) { const e = document.getElementById(id); if (e?.matches('[data-keep]') && (!e.options || [...e.options].some(o => o.value == v))) e.value = v }
  filter(); if (view == 'geld') G.input(); check(); $('#q').textContent = quote(); year(); stat();
  if (focus && $('#fest').hidden) document.querySelector(focus)?.focus({ preventScroll: true });
}
const later = () => { clearTimeout(dt); dt = setTimeout(() => typing() ? pending = true : draw(), 220) };
const stat = () => { const s = S.status(); $('#sy').textContent = { full: 'Speicher voll', auth: 'Neu anmelden', off: 'Offline', busy: s.dirty ? 'Speichert' : 'Gespeichert' }[s.state] || (s.dirty ? 'Speichert' : 'Gespeichert') };
function year(all = 1) {
  if (!C) return; const n = real(), f = Math.max(0, Math.min(100, (n - new Date(C.year, 0, 1)) / (YL() * DAY) * 100)), k = 1 - doy();
  $('#yt').innerHTML = k > 0 ? `<span>Start in <b>${k}</b> ${k == 1 ? 'Tag' : 'Tagen'}</span>` : `<span><b class="n">${f.toLocaleString('de-DE', { minimumFractionDigits: 4, maximumFractionDigits: 4 }).replace(/\d/g, '<i>$&</i>')} %</b> vorbei</span> <span>&ensp;<b>${Math.max(0, YL() - doy())}</b> Tage</span>`;
  if (!all) return; const s = innerWidth < 900 ? 5 : 1, c = Math.ceil(doy() / s); $('#yr').innerHTML = Array.from({ length: Math.ceil(YL() / s) }, (_, i) => `<i class="${i + 1 < c ? 'y' : i + 1 == c ? 'k' : ''}" style="--c:${pc(phase(add(Y0(), i * s)).k)}"></i>`).join('');
}
/* Hell und dunkel nach Sonnenstand am Ort der aktuellen Phase */
const sun = (d, [la, lo]) => { const r = Math.PI / 180, s = x => Math.sin(x * r), j = Math.round(d / DAY + 2440587.5 - 2451545 - .0009 + lo / 360) + .0009 - lo / 360, M = 357.5291 + .98560028 * j, L = M + 1.9148 * s(M) + .02 * s(2 * M) + .0003 * s(3 * M) + 282.9372, tr = j + .0053 * s(M) - .0069 * s(2 * L), de = Math.asin(s(L) * s(23.4397)), w = Math.acos((s(-.833) - s(la) * Math.sin(de)) / (Math.cos(la * r) * Math.cos(de))) / r / 360, U = x => new Date((x + 2451545 - 2440587.5) * DAY); return [U(tr - w), U(tr + w)] };
const light = () => {
  const n = real(); let t = theme; if (t == 'auto') { if (C) { const [a, b] = sun(n, phase(iso(n)).geo); t = n >= a && n < b ? 'light' : 'dark' } else t = matchMedia('(prefers-color-scheme:dark)').matches ? 'dark' : 'light' }
  document.documentElement.dataset.theme = t; $('meta[name=theme-color]').content = getComputedStyle(document.documentElement).getPropertyValue('--b0').trim();
};

/* ---------- Eingaben ---------- */
const COUNTS = ['td', 'del', 'sug', 'hab', 'odel', 'undo', 'move'];
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-a]'); if (open && !e.target.closest('.ac,.ed')) { open = ''; if (!b) return draw(e.target.id && e.target.matches('input') ? '#' + e.target.id : '') } if (!b) return; const { a, i, k, h, s } = b.dataset; let fo = `[data-a="${a}"]${h ? `[data-h="${h}"]` : ''}${i ? `[data-i="${i}"]` : ''}${k ? `[data-k="${k}"]` : ''}`;
  if (a == 'file') return $('#file').click();
  if (a == 'sync') { await S.sync(); return draw() }
  if (a == 'theme') { theme = k; try { localStorage.setItem('os27.theme', theme) } catch {} return draw(fo) }
  if (a.startsWith('m-')) return draw(G.click(a, b.dataset) ?? fo);
  if (a.startsWith('r-')) { const z = RB.click(a, k); if (z != null) draw(z); return }
  if (a == 'fest') { clearTimeout(pt); $('#fest').hidden = true; return }
  if (a == 'gfin') { S.put('ziel:gmat', { ...S.get('ziel:gmat'), f: 1 }); party(S.get('ziel:gmat').v, 'GMAT abgeschlossen', '--gmat') }
  if (a == 'gdel') { gedit = true; fo = '#gs' }
  if (a == 'exp') return backup();
  if (a == 'wid') { const x = fetch('widget-start.js').then(r => r.text()).then(t => new Blob([t.replace('__URL__', S.db.url).replace('__KEY__', S.db.key).replace('__APP__', location.origin + location.pathname)], { type: 'text/plain' })); try { await navigator.clipboard.write([new ClipboardItem({ 'text/plain': x })]); say('Kopiert. Jetzt in Scriptable einfügen.') } catch { say('Kopieren hat nicht geklappt.') } return }
  if (a == 'out') { if (sure != 'out') { sure = 'out'; setTimeout(() => { if (sure) { sure = ''; if (view == 'konto') later() } }, 5000); return draw(fo) } sure = ''; if (!await S.logout()) { say('Abmelden geht erst, wenn alles gespeichert ist. Prüf dein Internet.'); return draw() } view = 'heute'; return draw() }
  if (a == 'bks') { try { alt = await S.sicherungen() } catch { return say('Dafür brauchst du Internet.') } if (!alt.length) { alt = null; return say('Noch kein früherer Stand da.') } return draw('#bk') }
  if (a == 'bk') { const x = $('#bk').value; try { await S.zurueck(x); alt = null; say(`Stand vom ${fd(x.slice(0, 10))} ist wieder da.`) } catch { say('Dafür brauchst du Internet.') } return draw() }
  const t = i && S.get(i);
  if (a == 'view') { view = k; open = det = nd = ''; alt = null; gedit = false; plan1 = false; scrollTo(0, 0); if (k == 'geld') { G.reset(); G.load().then(n => { if (n && view == 'geld') refresh() }) } }
  if (a == 'td' && t) S.put(i, { ...t, d: t.d ? null : T });
  if (a == 'open') { open = open == i ? '' : i; if (open) fo = '.ac button' }
  if (a == 'tag') { plan1 = k == '1'; open = '' }
  if (a == 'move' && t) { S.put(i, plan1 ? { ...t, a: null, f: null } : { ...t, a: add(T, 1), f: null }); open = ''; say(plan1 ? 'Steht auf Heute.' : 'Steht auf Morgen.') }
  if (a == 'nd') { nd = i; draw(fo); if (b.closest('.mos')) $('.nt').scrollIntoView({ block: 'center' }); return }
  if (a == 'dadd') setD(k, i, sum(k, i, i) + 1);
  if (a == 'dsub') setD(k, i, sum(k, i, i) - 1);
  if (a == 'del') { const o = S.del(i); open = ''; say('Gelöscht.', () => S.put(i, o)); fo = '' }
  if (a == 'sug') { addTodo(JSON.parse(s)); fo = '' }
  if (a == 'add') { if (k == 'bew') { quick = !quick; fo = '#qc' } else setW(k, wv(k) + 1) }
  if (a == 'sub') setW(k, wv(k) - 1);
  if (a == 'tab') { tab = k; det = ''; document.querySelectorAll('[data-keep]').forEach(x => x.value = '') }
  if (a == 'det') det = det == i ? '' : i;
  if (a == 'rdel') { const o = S.del(i); det = ''; say(o.co + ' gelöscht.', () => S.put(i, o)); fo = '' }
  if (a == 'setf') { view = 'ziele'; scrollTo(0, 0); fo = '#' + k }
  if (a == 'zadd') setTarget(k, Math.min(168, target(k) + 1));
  if (a == 'zsub') setTarget(k, Math.max(isOwn(k) ? 1 : 0, target(k) - 1));
  if (a == 'odel') { const o = S.del(k); say(o.n + ' gelöscht.', () => S.put(k, o)); fo = '' }
  if (a == 'hab') {
    if (i == T && h == 0) { const f = frog(); if (f) S.put(f.id, { ...f, d: f.d ? null : T }); else say('Leg zuerst einen Frog fest.') }
    else { const d = day(i), n = [...d.h], y = n[h] ? 0 : 1; for (let j = 0; j < C.habits.length; j++) n[j] = n[j] || 0; n[h] = y; S.put('day:' + i, { ...d, h: n }) }
  }
  if (a == 'undo') { undo?.(); undo = null; $('#msg').hidden = true; fo = '' }
  if (COUNTS.includes(a)) stamp();
  draw(fo);
});
document.addEventListener('change', async e => {
  const { c, i, k, f } = e.target.dataset, v = e.target.value;
  if (e.target.id == 'file') { const x = e.target.files[0]; if (!x) return; try { const t = await x.text(); await S.vorher().catch(() => {}); const n = S.restore(t); view = 'heute'; draw(); say(`${n} ${n == 1 ? 'Eintrag' : 'Einträge'} geladen.`) } catch { say('Das ist keine passende Datei.') } return }
  if (!c) { if (e.target.id?.startsWith('m-')) G.input(); return }
  if (c.startsWith('m-')) { if (G.change(c, i, v)) later(); return }
  if (c == 'val') { const n = parseFloat(v.replace(',', '.')); if (n >= 0 && n <= 168) setW(k, k == 'gmat' ? Math.round(n * 4) / 4 : Math.round(n)); return later() }
  if (c == 'z') { const n = Math.round(parseFloat(v.replace(',', '.'))); if (n >= (isOwn(k) ? 1 : 0) && n <= 168) setTarget(k, n); return later() }
  if (c == 'dv') { const n = parseFloat(v.replace(',', '.')); if (n >= 0 && n <= 24) setD(k, i, k == 'gmat' ? Math.round(n * 4) / 4 : Math.round(n)); return later() }
  if (c == 'tt') { const o = S.get(i), w = v.trim(); if (o && w && w != o.t) { const { k: _, v: __, ...r } = o; S.put(i, isOwn(o.k) ? { ...o, t: w } : { ...r, ...mk(w) }); stamp() } open = ''; return later() }
  if (c == 'dat') { if (!moveDate(+i, v)) say('Das passt nicht in die Reihenfolge deiner Termine.'); return later() }
  if (c == 'fr0') { const w = v.trim(), o = frog(), x = twin(w, o); if (x) { if (o) S.put(o.id, { ...o, f: null }); S.put(x.id, { ...x, f: T, a: null }) } else if (w) { if (o) { if (o.t != w) S.put(o.id, { c: o.c, d: o.d, f: T, ...mk(w) }) } else addTodo({ ...mk(w), f: T }); say('Steht auf Heute.') } else if (o) { for (const x of list()) if (x.f && x.id != o.id) S.put(x.id, { ...x, f: null }); S.del(o.id); say('Gelöscht.', () => S.put(o.id, o)) } stamp(); return later() }
  if (c == 'fr1') { const w = v.trim(), o = tomorrow(), f = add(T, 1), x = twin(w, o); if (x) { if (o) S.put(o.id, { ...o, f: null, a: f }); S.put(x.id, { ...x, f, a: null }) } else if (w) { if (o) { if (o.t != w) S.put(o.id, { c: o.c, f, ...mk(w) }) } else addTodo({ ...mk(w), f }); say('Steht morgen auf Heute.') } else if (o) S.del(o.id); return later() }
  const r = S.get(i); if (!r) return;
  if (c == 'out') { S.put(i, { ...r, out: v, ...(v == 'Pending' ? { last: T } : {}) }); return draw() }
  if (c == 'stage') { S.put(i, { ...r, stage: +v, last: T, out: outc({ ...r }) == 'Ghosted' ? 'Pending' : r.out, ...(r.tab == 'm' && v == 2 && !r.date ? { date: T } : {}) }); return draw() }
  if (c == 'fld') {
    if ((f == 'co' && !v.trim()) || (f == 'date' && !v && r.tab != 'm')) { e.target.value = r[f]; return }
    const n = { ...r, [f]: v.trim() }; if (f == 'date' && r.tab != 'm' && (r.last == r.date || r.last < v)) n.last = v;
    if (f == 'city' && !r.land && landOf(v)) { n.land = landOf(v); const l = $('#d-land'); if (l) l.value = n.land }
    S.put(i, n); pending = true;
  }
});
addEventListener('keydown', e => { if (RB.offen()) { const z = { ArrowRight: 'r-next', ' ': 'r-next', ArrowLeft: 'r-back', Escape: 'r-zu' }[e.key]; if (z) { e.preventDefault(); e.stopPropagation(); if (!e.repeat) { const q = RB.click(z); if (q != null) draw(q) } } return } if (!$('#fest').hidden) { e.preventDefault(); e.stopPropagation(); if (['Enter', 'Escape', ' '].includes(e.key) && !e.repeat) { clearTimeout(pt); $('#fest').hidden = true } return } if (e.key == 'Tab') document.documentElement.dataset.kb = 1 }, true); addEventListener('pointerdown', () => delete document.documentElement.dataset.kb, true);
document.addEventListener('focusin', e => { if (['val', 'z'].includes(e.target.dataset?.c)) e.target.select() });
document.addEventListener('focusout', () => setTimeout(() => { if (pending && !typing()) draw() }, 220));
document.addEventListener('input', e => { if (e.target.matches('.ct label input')) e.target.style.width = (Math.max(1, e.target.value.length) * .6 + .3).toFixed(2) + 'em'; if (e.target.type == 'date') { e.target.previousElementSibling.textContent = dtext(e.target.value); e.target.parentElement.classList.toggle('leer', !e.target.value) } if (e.target.id == 'find') filter(); if (e.target.id?.startsWith('m-')) G.input() });
document.addEventListener('keydown', e => { if (e.key == 'Enter' && e.target.dataset?.c && e.target.matches('input')) { if (e.target.dataset.c == 'tt') { open = ''; later() } e.target.blur() } });
document.addEventListener('submit', async e => {
  e.preventDefault(); const id = e.target.id, g = x => $('#' + x)?.value.trim() || '', clear = () => e.target.querySelectorAll('[data-keep]').forEach(x => x.value = '');
  if (id.startsWith('m-')) return G.submit(id);
  if (id == 'fl') {
    $('#lg').disabled = true; $('#er').textContent = '';
    try { await S.login(g('em'), $('#pw').value); view = 'heute'; draw() }
    catch (x) { $('#lg').disabled = false; $('#er').textContent = x.message == 'fremd' ? 'Hier warten noch Einträge eines anderen Zugangs. Melde dich zuerst damit an.' : /invalid/i.test(x.message) ? 'E-Mail oder Passwort stimmt nicht.' : 'Keine Verbindung. Versuch es gleich noch einmal.' }
    return;
  }
  if (id == 'ft') { const v = g('nt'); if (!v) return; addTodo({ ...mk(v), ...(plan1 ? { a: add(T, 1) } : {}) }); clear(); stamp(); draw('#nt') }
  if (id == 'fo') { const n = g('on'); if (!n) return; S.put('own:' + S.uid(), { n, z: Math.min(99, Math.max(1, parseInt(g('oz')) || 1)), c: Date.now() }); clear(); draw('#on') }
  if (id == 'fq') { const co = g('qc'); if (!co) return; addApp({ tab: sig('a') ? 'b' : 'a', co, ch: 'E-Mail', date: T, term: sig('a') ? '' : C.term }); clear(); say(co + ' steht jetzt unter Bewerbungen.'); draw('#qc') }
  if (id == 'fn') { const co = g('c-co'); if (!co) return; const x = { tab, co, city: g('c-city'), land: g('c-land') || landOf(g('c-city')) }; const n = addApp(tab == 'm' ? { ...x, prog: g('c-prog'), start: C.start } : { ...x, fn: g('c-fn'), type: g('c-type'), ch: g('c-ch') || 'E-Mail', term: g('c-term') || (tab == 'a' ? C.term : ''), date: T }); if (tab == 'm') det = n; clear(); draw(tab == 'm' ? '#d-dl' : '#c-co') }
  if (id == 'fg') {
    const w = g('gs'), v = +w, Z = S.get('ziel:gmat'); if (!w && Z) { gedit = false; S.del('ziel:gmat'); say('Score gelöscht.', () => S.put('ziel:gmat', Z)); return draw() }
    if (!(v >= 205 && v <= 805 && v % 10 == 5)) return say('Ein GMAT-Ergebnis liegt zwischen 205 und 805 und endet auf 5.');
    clear(); gedit = false; if (e.submitter?.dataset.k == 'probe') { S.put('test:' + S.uid(), { v, d: T, c: Date.now() }); say(`Probetest mit ${v} eingetragen.`); return draw() }
    const f = v >= C.gmat.to ? 1 : 0; S.put('ziel:gmat', { v, d: T, f }); if (f) party(v, 'GMAT geschafft', '--gmat'); draw();
  }
});
async function backup() {
  const name = `2027-Sicherung-${T}.json`, file = new File([S.backup()], name, { type: 'application/json' });
  if (/iPhone|iPad|Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1 && navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file] }) } catch {} return }
  const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

/* ---------- Start ---------- */
/* Beim Tippen nicht stören. Ein leeres Feld ohne Eingabe darf neu gezeichnet werden und behält den Cursor. */
const refresh = () => { const e = document.activeElement; if (!typing()) draw(); else if (e.matches('[data-keep]') && !e.value) draw('#' + e.id); else pending = true };
S.listen(refresh, () => { if (C) { stat(); if (view == 'konto' && !typing() && S.status().state != 'busy') later() } });
const tick = () => { const n = day0(); if (n != T) { T = n; open = nd = ''; plan1 = false; refresh() } else if (pending && !typing()) draw(); light() };
draw(); S.sync().then(() => { if (!C) draw() });
setInterval(() => { if (!document.hidden) year(0) }, 1000); setInterval(tick, 30000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) tick() });
let iw = innerWidth; addEventListener('resize', () => { if ([700, 900].some(b => (iw < b) != (innerWidth < b))) refresh(); iw = innerWidth; if (C) dress(deco()) });
navigator.storage?.persist?.();
if ('serviceWorker' in navigator) {
  const had = !!navigator.serviceWorker.controller; navigator.serviceWorker.register('sw.js').catch(() => {});
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (had && !typing()) location.reload() });
}

/* ---------- Himmel: Sterne, im Advent Schnee, in der Regenzeit Regen ---------- */
const c = $('#sky'), x = c.getContext('2d'), still = matchMedia('(prefers-reduced-motion:reduce)').matches, st = Array.from({ length: 170 }, () => ({ x: Math.random(), y: Math.random(), z: .25 + Math.random() ** 3, p: Math.random() * 6.28 }));
const sky = t => {
  const dk = document.documentElement.dataset.theme == 'dark', d = document.documentElement.dataset.deco, m = !dk ? '' : d == 'xmas' ? 'snow' : d == 'rain' ? 'rain' : 'star';
  if (!still) setTimeout(() => requestAnimationFrame(sky), m == 'star' ? 90 : m ? 32 : 1000);
  const r = Math.min(2, devicePixelRatio || 1), W = innerWidth, H = innerHeight; if (c.width != Math.round(W * r) || c.height != Math.round(H * r)) { c.width = Math.round(W * r); c.height = Math.round(H * r) }
  x.setTransform(r, 0, 0, r, 0, 0); x.clearRect(0, 0, W, H); if (!m) return; x.fillStyle = '#fff'; x.strokeStyle = '#a9dcf0'; x.lineCap = 'round';
  const n = m == 'star' ? W < 700 ? 90 : 170 : W < 700 ? 38 : 80;
  for (let i = 0; i < n; i++) {
    const s = st[i];
    if (m == 'star') { x.globalAlpha = (.3 + .7 * s.z) * (.72 + .28 * Math.sin(t * .0009 + s.p)); x.beginPath(); x.arc(((s.x + t * 1.6e-6 * s.z) % 1) * W, ((s.y + t * .5e-6 * s.z) % 1) * H, .5 + s.z * 1.15, 0, 6.3); x.fill() }
    else if (m == 'snow') { x.globalAlpha = .25 + .5 * s.z; x.beginPath(); x.arc(s.x * W + Math.sin(t * .0004 + s.p) * 16, ((s.y + t * 2.1e-5 * (.5 + s.z)) % 1) * (H + 10) - 5, .9 + s.z * 1.5, 0, 6.3); x.fill() }
    else { const Y = ((s.y + t * 3.6e-4 * (.6 + s.z)) % 1) * (H + 60) - 30, l = 12 + s.z * 16; x.globalAlpha = .1 + .22 * s.z; x.lineWidth = 1.2; x.beginPath(); x.moveTo(s.x * W, Y); x.lineTo(s.x * W - l * .12, Y + l); x.stroke() }
  }
  x.globalAlpha = 1;
};
requestAnimationFrame(sky); if (still) addEventListener('resize', () => requestAnimationFrame(sky));
}
