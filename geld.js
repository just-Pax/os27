/* Geld: Ausgaben, Einnahmen, Konten und Depot. Alles von Hand eingetragen, Kurse kommen von selbst.
   geld:ID {y: aus|ein|kauf|verk|start|stand, v Betrag, w Währung, r Kurs zum Euro am Tag, d Tag, n Text, k Art, a Konto, s Wertpapier, q Stück}
   konto:ID {n, w}   kurs:ISIN {n Name, p {Tag: Euro}, m {Tag: Euro von Hand}, f zuletzt geholt} */
const ETF = [['IE00B4L5Y983', 'iShares Core MSCI World'], ['IE00BK5BQT80', 'Vanguard FTSE All-World (Acc)'], ['IE00B3RBWM25', 'Vanguard FTSE All-World (Dist)'], ['IE00B6R52259', 'iShares MSCI ACWI'], ['IE00BJ0KDQ92', 'Xtrackers MSCI World'], ['IE00BFY0GT14', 'SPDR MSCI World'], ['IE000BI8OT95', 'Amundi Core MSCI World'], ['IE00B5BMR087', 'iShares Core S&P 500'], ['IE00B53SZB19', 'iShares Nasdaq 100'], ['IE00BKM4GZ66', 'iShares Core MSCI Emerging Markets IMI'], ['IE00BTJRMP35', 'Xtrackers MSCI Emerging Markets'], ['IE00BF4RFH31', 'iShares MSCI World Small Cap'], ['LU0908500753', 'Amundi Stoxx Europe 600'], ['DE0005933931', 'iShares Core DAX']];
const ART = ['Essen', 'Einkauf', 'Transport', 'Reise', 'Wohnen', 'Freizeit', 'Sonstiges'], ORT = { 'Asia/Manila': 'PHP', 'Asia/Singapore': 'SGD', 'Europe/London': 'GBP', 'Europe/Zurich': 'CHF', 'Asia/Bangkok': 'THB', 'Asia/Kuala_Lumpur': 'MYR', 'Asia/Hong_Kong': 'HKD', 'Asia/Tokyo': 'JPY', 'Asia/Seoul': 'KRW', 'Asia/Taipei': 'TWD', 'Asia/Dubai': 'AED', 'Asia/Jakarta': 'IDR', 'Asia/Makassar': 'IDR', 'Asia/Ho_Chi_Minh': 'VND', 'Asia/Saigon': 'VND', 'America/New_York': 'USD' };
const VORN = ['EUR', 'PHP', 'SGD', 'USD', 'GBP', 'CHF'], ISIN = /\b[A-Z]{2}[A-Z0-9]{9}\d\b/, FX = 'https://api.frankfurter.dev/v2/rates?base=EUR';

export default ({ S, esc, say, draw, add, dd, D, fd, T, C, chk }) => {
  let mode = 'aus', form = '', open = '', all = false, mon = '', day = '', dayT = '', lauf = null, nochmal = false, err = false, sure = '';
  let fx = { d: '', r: {} }; try { fx = JSON.parse(localStorage.getItem('os27.fx')) || fx } catch {}
  const Y0 = () => C().year + '-01-01', $ = s => document.querySelector(s), wer = (() => { try { return ORT[Intl.DateTimeFormat().resolvedOptions().timeZone] || 'EUR' } catch { return 'EUR' } })();
  const names = (() => { try { return new Intl.DisplayNames(['de'], { type: 'currency' }) } catch { return { of: x => x } } })();
  /* 1.234,50 und 1234.5 lesen */
  const zahl = t => { t = String(t ?? '').replace(/[\s€]/g, '').replace('−', '-'); if (t.includes(',') && t.lastIndexOf('.') > t.lastIndexOf(',')) t = t.replace(/,/g, ''); else if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.'); else if (/^-?[1-9]\d{0,2}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, ''); return /^-?\d*\.?\d+$/.test(t) ? +t : NaN };
  const geld = (v, w = 'EUR', o = {}) => { try { return v.toLocaleString('de-DE', { style: 'currency', currency: w, ...o }) } catch { return v.toLocaleString('de-DE', { maximumFractionDigits: 6 }) + ' ' + w } };
  const rund = v => geld(v, 'EUR', Math.abs(v) >= 1000 ? { maximumFractionDigits: 0 } : {}), stk = q => q.toLocaleString('de-DE', { maximumFractionDigits: 6 }), pm = v => (v >= 0 ? '+' : '−') + rund(Math.abs(v));

  /* ---------- Kurse ---------- */
  const rate = w => w == 'EUR' ? 1 : fx.r[w] || 0, eur = x => { const r = x.w == 'EUR' ? 1 : x.r || rate(x.w); return r ? x.v / r : 0 };
  const holen = async q => { const c = new AbortController(), t = setTimeout(() => c.abort(), 6000); try { const r = await fetch(FX + q, { signal: c.signal }); if (!r.ok) throw 0; return Object.fromEntries((await r.json()).map(x => [x.quote, x.rate])) } finally { clearTimeout(t) } };
  const kursAm = async (w, d) => { if (w == 'EUR') return 1; if (d >= T() && fx.d == T()) return rate(w); try { return (await holen(`&quotes=${w}&date=${d > T() ? T() : d}`))[w] || 0 } catch { return 0 } };
  const rows = () => S.all('geld:').sort((a, b) => a.d.localeCompare(b.d) || a.c - b.c), kontos = () => S.all('konto:').sort((a, b) => a.c - b.c);
  const kn = s => S.get('kurs:' + s)?.n || ETF.find(e => e[0] == s)?.[1] || s;
  const preis = (s, d, R = rows()) => { const K = S.get('kurs:' + s) || {}, P = { ...K.p, ...K.m }, k = Object.keys(P).sort(), x = k.filter(q => q <= d).at(-1); if (x) return { v: P[x], d: x }; const b = R.filter(r => r.s == s && r.q && r.v && r.y != 'start' && r.d <= d).at(-1); return b ? { v: eur(b) / b.q, d: b.d } : k[0] ? { v: P[k[0]], d: k[0] } : null };
  /* Frühere Tage rechnen mit dem Kurs, der damals gespeichert wurde */
  const kursBis = (w, s, R) => w == 'EUR' ? 1 : s < T() && R.filter(x => x.w == w && x.r && x.d <= s).at(-1)?.r || rate(w);
  const saldo = (k, s = T(), R = rows()) => { let b = null; for (const x of R) if (x.a == k.id && x.d <= s) { if (x.y == 'stand') b = x.v; else if (b != null) b += (x.y == 'ein' || x.y == 'verk' ? 1 : -1) * (x.w == k.w ? x.v : eur(x) * kursBis(k.w, s, R)) } return b ?? 0 };
  const depot = (s = T(), R = rows()) => { const m = new Map(); for (const x of R) if (x.s && x.d <= s) { const p = m.get(x.s) || { s: x.s, q: 0, k: 0 }; if (x.y == 'verk') { p.k *= p.q > x.q ? 1 - x.q / p.q : 0; p.q = Math.max(0, p.q - x.q) } else { p.q += x.q; p.k += x.y == 'start' ? x.q * (preis(x.s, x.d, R)?.v || 0) : eur(x) } m.set(x.s, p) } return [...m.values()].filter(p => p.q > 1e-9).map(p => ({ ...p, w: p.q * (preis(p.s, s, R)?.v || 0) })) };
  const summe = (s = T(), R = rows()) => kontos().reduce((a, k) => { const r = kursBis(k.w, s, R); return a + (r ? saldo(k, s, R) / r : 0) }, 0) + depot(s, R).reduce((a, p) => a + p.w, 0);

  /* Einmal am Tag: Wechselkurse, fehlende Umrechnungen, Wertpapierkurse */
  const load = force => { if (lauf) { nochmal = true; return lauf } lauf = (async () => { let n = false; try { do { nochmal = false; n = await einmal(force) || n } while (nochmal) } finally { lauf = null } return n })(); return lauf };
  const einmal = async force => {
    let neu = false;
      if (fx.d != T() || force) try { fx = { d: T(), r: await holen('') }; neu = true; try { localStorage.setItem('os27.fx', JSON.stringify(fx)) } catch {} } catch {}
      const R = rows(); for (const x of R.filter(x => x.w && x.w != 'EUR' && !x.r).slice(0, 20)) { const r = await kursAm(x.w, x.d); const o = S.get(x.id); if (r && o && !o.r) { S.put(x.id, { ...o, r }); neu = true } }
      err = false;
      for (const p of depot()) {
        const K = S.get('kurs:' + p.s) || {}; if (!ISIN.test(p.s) || (K.f == T() && !force)) continue;
        const tage = R.filter(r => r.s == p.s).map(r => r.d), von = add(tage.reduce((a, b) => a < b ? a : b), -9), lim = add(T(), -780);
        let j = null; try { j = await S.rpc('kurs', { isin: p.s, von: von < lim ? lim : von }) } catch {}
        if (!j?.k) { err = true; continue }
        const P = { ...K.p }; for (const [d, v] of Object.entries(j.p || {})) if (dd(d, T()) < 12 || D(d).getDay() == 5 || tage.some(t => { const n = dd(d, t); return n >= 0 && n < 6 })) P[d] = v; P[j.d] = j.k;
        S.put('kurs:' + p.s, { ...S.get('kurs:' + p.s), n: kn(p.s), p: P, f: T() }); neu = true;
      }
    return neu || err;
  };

  /* ---------- Ansicht ---------- */
  const sel = (id, o, v, l) => `<select id="${id}" data-keep aria-label="${l}">${o.map(([k, n]) => `<option value="${esc(k)}" ${k == v ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select>`;
  const inp = (id, n, x = '') => `<input class="f" id="${id}" data-keep aria-label="${n}" placeholder="${n}" autocomplete="off" ${x}>`, dez = 'inputmode="decimal"';
  const wsel = (id, v = wer) => { const r = Object.keys(fx.r).filter(k => !VORN.includes(k) && /^[A-Z]{3,5}$/.test(k)).sort(); return `<select id="${id}" data-keep aria-label="Währung">${[...VORN, ...r].map(k => { let n = k; try { n = names.of(k) } catch {} return `<option value="${k}" ${k == v ? 'selected' : ''}>${k}${n && n != k ? ' ' + esc(n) : ''}</option>` }).join('')}</select>` };
  const ksel = id => { const k = kontos(); return k.length ? sel(id, [...k.map(x => [x.id, x.n]), ['', 'Ohne Konto']], k[0].id, 'Konto') : '' };
  const tag = () => { if (dayT != T()) { day = T(); dayT = T() } return `<input class="f" type="date" id="m-d" data-c="m-d" value="${day}" min="${MIN()}" max="${T()}" aria-label="Datum">` };
  const MIN = () => C().year - 1 + '-01-01';
  const papier = id => `${inp(id, 'Wertpapier oder ISIN', 'list="l-etf"')}`;

  function view() {
    const R = rows(), K = kontos(), P = depot(T(), R).sort((a, b) => b.w - a.w), W = summe(T(), R), first = R[0]?.d, b0 = first && first > Y0() ? first : Y0(), basis = first ? summe(b0, R) + R.filter(x => x.d > b0).reduce((a, x) => a + (x.y == 'start' ? x.q * (preis(x.s, x.d, R)?.v || 0) : x.y == 'stand' && R.find(z => z.y == 'stand' && z.a == x.a) == x ? eur(x) : 0), 0) : 0, hat = K.length || P.length;
    const kj = K.map(k => ({ k, b: saldo(k, T(), R) }));
    const wk = [...Array(53)].map((_, i) => add(Y0(), i * 7)), now = Math.max(0, wk.filter(d => d <= T()).length - 1), val = wk.map((d, i) => i == now && T() >= Y0() ? W : d <= T() && first && d >= first ? summe(d, R) : null), mx = Math.max(1, ...val.map(v => v || 0));
    const M = mon || T().slice(0, 7), A = R.filter(x => x.y == 'aus' && x.d.startsWith(M)), sa = A.reduce((s, x) => s + eur(x), 0), E = R.filter(x => x.y == 'ein' && x.d.startsWith(M)).reduce((s, x) => s + eur(x), 0), alle = [...new Set(A.map(x => x.k || 'Sonstiges'))].map(k => [k, A.filter(x => (x.k || 'Sonstiges') == k).reduce((s, x) => s + eur(x), 0)]).sort((a, b) => b[1] - a[1]), arten = alle.length > 5 ? [...alle.slice(0, 4), ['Übrige', alle.slice(4).reduce((s, x) => s + x[1], 0)]] : alle, amx = Math.max(1, ...arten.map(x => x[1])), weg = [...new Set(R.filter(x => x.s && !P.some(p => p.s == x.s)).map(x => x.s))].map(s => ({ s, q: 0, k: 0, w: 0 }));
    const L = R.filter(x => ['aus', 'ein'].includes(x.y) && x.d.startsWith(M)).reverse(), mn = (d, n) => { const x = D(d + '-01'); x.setMonth(x.getMonth() + n); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}` };
    return `<datalist id="l-etf">${[...new Map([...ETF, ...P.map(p => [p.s, kn(p.s)])])].map(([i, n]) => `<option value="${esc(n)}">${ISIN.test(i) ? i : ''}</option>`).join('')}</datalist>
  <section class="p vm"><div class="hd"><h2>Vermögen</h2>${hat && basis && T() > b0 ? `<span class="m">${pm(W - basis)} seit ${b0 == Y0() ? '1. Januar' : fd(b0)}</span>` : ''}</div>${hat ? `<div class="big n">${rund(W)}</div>${T() >= Y0() ? `<div class="sk vl" role="img" aria-label="Verlauf im Jahr">${val.map((v, i) => `<i class="${v != null ? 'y' : ''} ${i == now ? 'k' : ''}" ${v != null ? `style="height:${Math.max(6, v / mx * 100)}%" title="${fd(i == now ? T() : wk[i])}: ${rund(v)}"` : ''}></i>`).join('')}</div>` : ''}` : `<p class="m">Trag unten ein, was du hast: Konten mit Betrag, Wertpapiere mit Stückzahl. Ab dann rechnet die App mit.</p>`}</section>
  <div class="home"><div class="col"><section class="p" id="g-neu"><div class="tg mt">${[['aus', 'Ausgabe'], ['ein', 'Einnahme'], ['kauf', 'Sparplan']].map(([k, n]) => `<button data-a="m-mode" data-k="${k}" aria-pressed="${mode == k}">${n}</button>`).join('')}</div>
  <form class="mf" id="m-add">${mode == 'kauf' ? `<div class="r1">${papier('m-s')}</div><div class="r2">${inp('m-q', 'Stück', dez)}${inp('m-v', 'Betrag', dez)}</div><div class="r2">${wsel('m-w', 'EUR')}${tag()}</div>${K.length ? `<div class="r1">${ksel('m-a')}</div>` : ''}` : `<div class="r2">${inp('m-v', 'Betrag', dez)}${wsel('m-w')}</div><div class="r1">${inp('m-n', mode == 'aus' ? 'Wofür?' : 'Woher?')}</div><div class="r2">${mode == 'aus' ? sel('m-k', ART.map(a => [a, a]), 'Essen', 'Art') : ''}${tag()}${mode == 'ein' && K.length ? ksel('m-a') : ''}</div>${mode == 'aus' && K.length ? `<div class="r1">${ksel('m-a')}</div>` : ''}`}<div class="mb"><span id="m-e" class="m" role="status"></span><button class="go">Eintragen</button></div></form></section>
  <section class="p" id="g-dep"><div class="hd"><h2>Depot</h2>${plus('depot', 'Wertpapier hinzufügen')}</div>${form == 'depot' ? `<form class="mf" id="m-dep"><p class="m">Was du schon hast. Neue Käufe trägst du als Sparplan ein.</p><div class="r1">${papier('m-bs')}</div><div class="r2">${inp('m-bq', 'Stück', dez)}<button class="go">Hinzufügen</button></div></form>` : ''}
  ${P.length || weg.length ? `<div class="ml">${[...P, ...weg].map(p => { const x = preis(p.s, T(), R), g = p.w - p.k; return `<div><button data-a="m-open" data-i="${p.s}" aria-expanded="${open == p.s}"><span>${esc(kn(p.s))}<small>${!p.q ? 'Verkauft' : stk(p.q) + ' Stück'}${x && p.q ? `, ${geld(x.v)}${x.d < add(T(), -5) ? ' am ' + fd(x.d) : ''}` : ''}</small></span><b class="n">${!p.q ? '' : x ? rund(p.w) : 'Kurs fehlt'}${x && p.k > 0 && Math.abs(g) >= .005 ? `<small>${g >= 0 ? '+' : '−'}${Math.abs(g / p.k * 100).toLocaleString('de-DE', { maximumFractionDigits: 1 })} %</small>` : ''}</b></button>${open == p.s ? papierDetail(p, R) : ''}</div>` }).join('')}</div>${err ? '<p class="m">Manche Kurse sind gerade nicht abrufbar. Du siehst den letzten Stand.</p>' : ''}` : form == 'depot' ? '' : '<p class="m">Noch keine Wertpapiere.</p>'}</section>
  <section class="p" id="g-kto"><div class="hd"><h2>Konten</h2>${plus('konto', 'Konto hinzufügen')}</div>${form == 'konto' ? `<form class="mf" id="m-kto"><div class="r1">${inp('m-kn', 'Name, zum Beispiel Girokonto')}</div><div class="r2">${inp('m-kv', 'Betrag heute', dez)}${wsel('m-kw', 'EUR')}</div><div class="mb"><span></span><button class="go">Hinzufügen</button></div></form>` : ''}
  ${kj.length ? `<div class="ml">${kj.map(({ k, b }) => `<div><button data-a="m-open" data-i="${k.id}" aria-expanded="${open == k.id}"><span>${esc(k.n)}${k.w == 'EUR' ? '' : `<small>${geld(b, k.w)}</small>`}</span><b class="n">${rate(k.w) ? geld(b / rate(k.w)) : 'Kurs folgt'}</b></button>${open == k.id ? `<div class="md"><label>Neuer Stand in ${k.w}<input class="f" ${dez} data-c="m-st" data-i="${k.id}" value="" placeholder="${b.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}" autocomplete="off"></label><button class="b" data-a="m-kd" data-i="${k.id}">${sure == k.id ? 'Ja, löschen' : 'Konto löschen'}</button></div>` : ''}</div>`).join('')}</div>` : form == 'konto' ? '' : '<p class="m">Noch keine Konten.</p>'}</section></div>
  <div class="col"><section class="p" id="g-mon"><div class="hd"><h2>${fd(M + '-01', { month: 'long' })}</h2><div class="ct"><button data-a="m-mon" data-k="${mn(M, -1)}" aria-label="Monat davor">‹</button><button data-a="m-mon" data-k="${mn(M, 1)}" aria-label="Monat danach" ${M >= T().slice(0, 7) ? 'disabled' : ''}>›</button></div></div>
  <div class="big n">${rund(sa)}<small>ausgegeben</small></div>${E ? `<p class="m">${rund(E)} eingenommen</p>` : ''}
  ${arten.length ? `<div class="ar">${arten.map(([k, v]) => `<span>${esc(k)}</span><div><i style="width:${Math.max(2, v / amx * 100)}%"></i></div><b class="n">${rund(v)}</b>`).join('')}</div>` : ''}
  ${L.length ? `<div class="ml">${(all ? L : L.slice(0, 5)).map(x => `<div><button data-a="m-open" data-i="${x.id}" aria-expanded="${open == x.id}"><span>${esc(x.n || x.k || (x.y == 'ein' ? 'Einnahme' : 'Ausgabe'))}<small>${fd(x.d, { day: 'numeric', month: 'short' })}${x.w != 'EUR' ? ', ' + geld(x.v, x.w) : ''}</small></span><b class="n">${x.w != 'EUR' && !x.r && !rate(x.w) ? 'Kurs folgt' : (x.y == 'ein' ? '+' : '') + geld(eur(x))}</b></button>${open == x.id ? `<button class="b" data-a="m-del" data-i="${x.id}">Löschen</button>` : ''}</div>`).join('')}</div>${L.length > 5 ? `<button class="b" data-a="m-all">${all ? 'Weniger' : `Alle ${L.length} zeigen`}</button>` : ''}` : '<p class="m">Noch nichts eingetragen.</p>'}</section></div></div>`;
  }
  const plus = (k, l) => `<div class="ct"><button class="${form == k ? '' : 'pls'}" data-a="m-form" data-k="${k}" aria-label="${form == k ? 'Schließen' : l}" aria-expanded="${form == k}">${form == k ? '×' : '+'}</button></div>`;
  const papierDetail = (p, R) => `<div class="md"><div class="mk">${R.filter(x => x.s == p.s).reverse().map(x => `<div><span>${{ kauf: 'Gekauft', verk: 'Verkauft', start: 'Bestand' }[x.y]}, ${fd(x.d, { day: 'numeric', month: 'short' })}</span><span class="n">${stk(x.q)} Stück${x.v ? ', ' + geld(x.v, x.w) : ''}</span><button data-a="m-del" data-i="${x.id}" aria-label="Eintrag vom ${fd(x.d)} löschen">×</button></div>`).join('')}</div>
  <label>Name<input class="f" data-c="m-name" data-i="${p.s}" value="${esc(kn(p.s))}" autocomplete="off"></label><label>Kurs von Hand in Euro<input class="f" ${dez} data-c="m-kurs" data-i="${p.s}" placeholder="${(preis(p.s, T(), R)?.v || 0).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}" autocomplete="off"></label>
  ${!p.q ? '' : `<form class="r3" id="m-ver" data-i="${p.s}">${inp('m-vq', 'Stück', dez)}${inp('m-vv', 'Erlös in Euro', dez)}${ksel('m-va')}<button class="b">Verkaufen</button></form>`}</div>`;

  /* ---------- Eingaben ---------- */
  const find = t => { t = t.trim(); const i = t.toUpperCase().match(ISIN)?.[0]; if (i) { const n = t.replace(new RegExp(i, 'i'), '').replace(/[,()]/g, '').trim(); return { s: i, n } } const e = [...ETF, ...S.all('kurs:').map(k => [k.id.slice(5), k.n || ''])].find(([, n]) => n.toLowerCase() == t.toLowerCase()); return e ? { s: e[0], n: e[1] } : { s: 'x' + S.uid(), n: t } };
  const merke = ({ s, n }) => { const K = S.get('kurs:' + s); if (!K || (n && !K.n)) S.put('kurs:' + s, { p: {}, m: {}, ...K, n: n || K?.n || ETF.find(e => e[0] == s)?.[1] || s }) };
  const neu = x => { const id = 'geld:' + S.uid(); S.put(id, { ...x, c: Date.now() }); return id }, v = id => $('#' + id)?.value ?? '', leer = (...i) => i.forEach(q => { const e = $('#' + q); if (e?.matches('select')) e.removeAttribute('data-keep'); else if (e) e.value = '' });
  const nach = () => { load().then(n => { if (n) draw('', true) }) };
  const input = () => {
    const e = $('#m-e'); if (!e) return; const b = zahl(v('m-v')), w = v('m-w'), q = zahl(v('m-q')); let t = '';
    if (b > 0 && w != 'EUR') t = rate(w) ? '= ' + geld(b / rate(w)) : 'Kurs folgt'; if (mode == 'kauf' && b > 0 && q > 0 && rate(w)) t = geld(b / rate(w) / q) + ' pro Stück'; e.textContent = t;
  };
  /* Sofort speichern. Fehlt der Kurs des Tages noch, trägt load() ihn nach. */
  const sofort = (w, d) => w == 'EUR' ? 1 : d == T() && fx.d == d ? rate(w) : 0;
  const submit = id => {
    if (id == 'm-add') {
      const b = zahl(v('m-v')), w = v('m-w') || 'EUR', d = day || T(), a = v('m-a'), y = mode;
      if (y == 'kauf') {
        const n = v('m-s'), q = zahl(v('m-q')); if (!n.trim()) return say('Welches Wertpapier?'); if (!(q > 0)) return say('Wie viele Stück?'); if (!(b > 0)) return say('Wie viel hast du bezahlt?');
        const p = find(n); leer('m-v', 'm-q', 'm-s'); merke(p); neu({ y, s: p.s, q, v: b, w, r: sofort(w, d), d, a }); say(`${stk(q)} Stück eingetragen.`);
      } else { if (!(b > 0)) return say('Wie viel war es?'); const n = v('m-n').trim(), k = v('m-k'); leer('m-v', 'm-n'); const r = sofort(w, d); neu({ y, v: b, w, r, d, n, a, ...(y == 'aus' ? { k } : {}) }); say(w != 'EUR' && r ? `${geld(b, w)} sind ${geld(b / r)}.` : 'Eingetragen.'); mon = d.slice(0, 7) == T().slice(0, 7) ? '' : d.slice(0, 7) }
      day = T(); draw(y == 'kauf' ? '#m-s' : '#m-v'); return nach();
    }
    if (id == 'm-dep') { const n = v('m-bs'), q = zahl(v('m-bq')); if (!n.trim()) return say('Welches Wertpapier?'); if (!(q > 0)) return say('Wie viele Stück?'); const p = find(n); merke(p); neu({ y: 'start', s: p.s, q, d: T() }); leer('m-bs', 'm-bq'); if (!ISIN.test(p.s)) { open = p.s; form = ''; say('Für dieses Wertpapier trägst du den Kurs von Hand ein.') } draw(form ? '#m-bs' : ''); return nach() }
    if (id == 'm-kto') { const n = v('m-kn').trim(), b = zahl(v('m-kv')), w = v('m-kw') || 'EUR'; if (!n) return say('Wie heißt das Konto?'); if (isNaN(b)) return say('Wie viel ist drauf?'); const i = 'konto:' + S.uid(); S.put(i, { n, w, c: Date.now() }); neu({ y: 'stand', a: i, v: b, w, d: T() }); leer('m-kn', 'm-kv'); form = ''; draw(); return nach() }
    if (id == 'm-ver') { const s = $('#m-ver').dataset.i, q = zahl(v('m-vq')), b = zahl(v('m-vv')), p = depot().find(x => x.s == s); if (!(q > 0) || !(b >= 0)) return say('Trag Stück und Erlös ein.'); if (q > p.q + 1e-9) return say(`Du hast nur ${stk(p.q)} Stück.`); const n = neu({ y: 'verk', s, q, v: b, w: 'EUR', r: 1, d: T(), a: v('m-va') }); leer('m-vq', 'm-vv'); say('Verkauf eingetragen.', () => S.del(n)); draw() }
  };
  const change = (c, i, t) => {
    if (c == 'm-d') { day = t && t <= T() && t >= MIN() ? t : T(); dayT = T(); if (t != day) { $('#m-d').value = day; say('Das Datum passt nicht. Es steht wieder auf heute.') } return }
    const n = zahl(t); if (t.trim() && (c == 'm-st' && isNaN(n) || c == 'm-kurs' && !(n > 0))) { say('Das ist kein Betrag.'); return true }
    if (c == 'm-st' && !isNaN(n)) { const k = S.get(i); neu({ y: 'stand', a: i, v: n, w: k.w, d: T() }); open = ''; say('Neuer Stand gespeichert.') }
    if (c == 'm-kurs' && n > 0) { const K = S.get('kurs:' + i) || { p: {} }; S.put('kurs:' + i, { ...K, m: { ...K.m, [T()]: n } }); say('Kurs gespeichert.') }
    if (c == 'm-name' && t.trim()) S.put('kurs:' + i, { p: {}, m: {}, ...S.get('kurs:' + i), n: t.trim() });
    return true;
  };
  const click = (a, { i, k }) => {
    if (a == 'm-mode') { mode = k; leer('m-w', 'm-k', 'm-a') } if (a == 'm-mon') { mon = k == T().slice(0, 7) ? '' : k; all = false; open = '' } if (a == 'm-all') all = !all;
    if (a == 'm-open') { open = open == i ? '' : i; sure = '' } if (a == 'm-form') { form = form == k ? '' : k; return form ? form == 'depot' ? '#m-bs' : '#m-kn' : null }
    if (a == 'm-del') { const o = S.del(i); say('Gelöscht.', () => S.put(i, o)); return '' }
    if (a == 'm-kd') { if (sure != i) { sure = i; return null } sure = ''; open = ''; for (const x of rows()) if (x.a == i) x.y == 'stand' ? S.del(x.id) : 0; S.del(i); say('Konto gelöscht.'); return '' }
    return null;
  };
  return { view, click, change, submit, input, load, reset: () => { form = open = mon = ''; all = false } };
};
