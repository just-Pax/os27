/* Geld: Ausgaben, Einnahmen, Konten und Depot. Alles von Hand eingetragen, Kurse kommen von selbst.
   geld:ID {y: aus|ein|kauf|verk|start|stand, v Betrag, w Währung, r Kurs zum Euro am Tag, d Tag, n Text, k Art, a Konto, s Wertpapier, q Stück}
   konto:ID {n, w}   fix:ID {y, v, w, n, k, a, s, bis: letzter erledigter Monat}   kurs:ISIN {n Name, a Art, p {Tag: Euro}, m {Tag: Euro von Hand}, f zuletzt geholt, x {t,l,b,f} Aufteilung} */
import DAT from './etf.js';
const ETF = [['IE00B4L5Y983', 'iShares Core MSCI World'], ['IE00BK5BQT80', 'Vanguard FTSE All-World (Acc)'], ['IE00B3RBWM25', 'Vanguard FTSE All-World (Dist)'], ['IE00B6R52259', 'iShares MSCI ACWI'], ['IE00BJ0KDQ92', 'Xtrackers MSCI World'], ['IE00BFY0GT14', 'SPDR MSCI World'], ['IE000BI8OT95', 'Amundi Core MSCI World'], ['IE00B5BMR087', 'iShares Core S&P 500'], ['IE00B53SZB19', 'iShares Nasdaq 100'], ['IE00BKM4GZ66', 'iShares Core MSCI Emerging Markets IMI'], ['IE00BTJRMP35', 'Xtrackers MSCI Emerging Markets'], ['IE00BF4RFH31', 'iShares MSCI World Small Cap'], ['LU0908500753', 'Amundi Stoxx Europe 600'], ['DE0005933931', 'iShares Core DAX']];
/* Krypto: Börsenkurse in Euro von Kraken. Gold: Referenzkurs je Gramm, Goldpapiere wie ETFs über die ISIN. */
const KRY = { BTC: ['Bitcoin', 'XBT'], ETH: ['Ethereum', 'ETH'], SOL: ['Solana', 'SOL'], XRP: ['XRP', 'XRP'], BNB: ['BNB', 'BNB'], ADA: ['Cardano', 'ADA'], DOGE: ['Dogecoin', 'XDG'], LINK: ['Chainlink', 'LINK'], AVAX: ['Avalanche', 'AVAX'], DOT: ['Polkadot', 'DOT'], LTC: ['Litecoin', 'LTC'], TRX: ['Tron', 'TRX'] };
const GOLD = [['XAU', 'Gold in Gramm'], ['DE000A0S9GB0', 'Xetra-Gold'], ['DE000EWG2LD7', 'EUWAX Gold II'], ['IE00B4ND3602', 'iShares Physical Gold']];
const ALLE = [...ETF, ...Object.entries(KRY).map(([k, v]) => [k, v[0]]), ...GOLD];
/* Gleicher Index, gleiche Aufteilung, eigene Kosten */
const WIE = { IE00B3RBWM25: ['IE00BK5BQT80', .19], IE00BJ0KDQ92: ['IE00B4L5Y983', .12], IE00BFY0GT14: ['IE00B4L5Y983', .12], IE000BI8OT95: ['IE00B4L5Y983', .12] };
const ORTE = { Nordamerika: 'USA Kanada', Europa: 'Großbritannien Schweiz Deutschland Frankreich Niederlande Irland Schweden Dänemark Italien Spanien Belgien Finnland Norwegen Österreich Portugal Luxemburg', 'Asien-Pazifik': 'Japan Australien Hongkong Singapur Neuseeland Israel', Schwellenländer: 'China Indien Taiwan Südkorea Brasilien Mexiko Südafrika Malaysia Thailand Polen Indonesien Türkei Griechenland Chile' };
const REG = Object.fromEntries(Object.entries(ORTE).flatMap(([r, l]) => l.split(' ').map(x => [x, r]))); REG['Saudi Arabien'] = REG['Vereinigte Arabische Emirate'] = 'Schwellenländer';
const LAND = { US: 'USA', CA: 'Kanada', DE: 'Deutschland', FR: 'Frankreich', GB: 'Großbritannien', CH: 'Schweiz', NL: 'Niederlande', IE: 'Irland', SE: 'Schweden', DK: 'Dänemark', IT: 'Italien', ES: 'Spanien', BE: 'Belgien', FI: 'Finnland', NO: 'Norwegen', AT: 'Österreich', LU: 'Luxemburg', JP: 'Japan', AU: 'Australien', HK: 'Hongkong', SG: 'Singapur', CN: 'China', IN: 'Indien', TW: 'Taiwan', KR: 'Südkorea', BR: 'Brasilien' };
const BRA = { Gesundheitswesen: 'Gesundheit', 'Nicht-zyklische Konsumgüter': 'Konsum', 'Zyklische Konsumgüter': 'Konsum', 'Dienstleistungen für Verbraucher': 'Konsum', 'Nicht-energetische Grundstoffe': 'Rohstoffe', 'Dienstleistungen für Unternehmen': 'Dienstleistungen', 'Nicht unternehmensbezogen': 'Übrige', Sonstige: 'Übrige' };
const FARBE = { ETFs: 1, Aktien: 2, Gold: 3, Krypto: 4, Nordamerika: 1, Europa: 2, 'Asien-Pazifik': 3, Schwellenländer: 4 }, ARTEN = ['ETFs', 'Aktien', 'Gold', 'Krypto', 'Anderes'];
const STD = [['main', 'Girokonto Main'], ['verr', 'Verrechnungskonto'], ['tag', 'Tagesgeld'], ['side', 'Girokonto Side'], ['bar', 'Bargeld']];
const ART = ['Essen', 'Einkauf', 'Freundin', 'Geschenke', 'Freizeit', 'Reise', 'Transport', 'Wohnen', 'Verträge', 'Versicherungen', 'Sonstiges'], EIN = ['Gehalt', 'Zuschüsse', 'Kapitalerträge', 'Verkäufe', 'Sonstiges'], ORT = { 'Asia/Manila': 'PHP', 'Asia/Singapore': 'SGD', 'Europe/London': 'GBP', 'Europe/Zurich': 'CHF', 'Asia/Bangkok': 'THB', 'Asia/Kuala_Lumpur': 'MYR', 'Asia/Hong_Kong': 'HKD', 'Asia/Tokyo': 'JPY', 'Asia/Seoul': 'KRW', 'Asia/Taipei': 'TWD', 'Asia/Dubai': 'AED', 'Asia/Jakarta': 'IDR', 'Asia/Makassar': 'IDR', 'Asia/Ho_Chi_Minh': 'VND', 'Asia/Saigon': 'VND', 'America/New_York': 'USD' };
const VORN = ['EUR', 'PHP', 'SGD', 'USD', 'GBP', 'CHF'], ISIN = /\b[A-Z]{2}[A-Z0-9]{9}\d\b/, FX = 'https://api.frankfurter.dev/v2/rates?base=EUR';

export default ({ S, dfeld, esc, say, draw, add, dd, D, fd, T, C, chk }) => {
  let jeden = false, ohne = new Set(), stueck = {}, ana = 'art', mode = 'aus', form = '', open = '', all = false, mon = '', day = '', dayT = '', lauf = null, nochmal = false, err = false, sure = '';
  let fx = { d: '', r: {} }; try { fx = JSON.parse(localStorage.getItem('os27.fx')) || fx } catch {}
  const Y0 = () => C().year + '-01-01', $ = s => document.querySelector(s), wer = (() => { try { return ORT[Intl.DateTimeFormat().resolvedOptions().timeZone] || 'EUR' } catch { return 'EUR' } })();
  const names = (() => { try { return new Intl.DisplayNames(['de'], { type: 'currency' }) } catch { return { of: x => x } } })();
  /* 1.234,50 und 1234.5 lesen */
  const zahl = t => { t = String(t ?? '').replace(/[\s€]/g, '').replace('−', '-'); if (t.includes(',') && t.lastIndexOf('.') > t.lastIndexOf(',')) t = t.replace(/,/g, ''); else if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.'); else if (/^-?[1-9]\d{0,2}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, ''); return /^-?\d*\.?\d+$/.test(t) ? +t : NaN };
  const geld = (v, w = 'EUR', o = {}) => { try { return v.toLocaleString('de-DE', { style: 'currency', currency: w, ...o }) } catch { return v.toLocaleString('de-DE', { maximumFractionDigits: 6 }) + ' ' + w } };
  const rund = v => geld(v, 'EUR', Math.abs(v) >= 1000 ? { maximumFractionDigits: 0 } : {}), stk = q => q.toLocaleString('de-DE', { maximumFractionDigits: 8 }), kurs = v => geld(v, 'EUR', v < 1 ? { maximumFractionDigits: 4 } : {}), menge = (q, s) => stk(q) + (s == 'XAU' ? ' Gramm' : KRY[s] ? ' ' + s : ' Stück'), pm = v => (v >= 0 ? '+' : '−') + rund(Math.abs(v));

  /* ---------- Kurse ---------- */
  const rate = w => w == 'EUR' ? 1 : fx.r[w] || 0, eur = x => { const r = x.w == 'EUR' ? 1 : x.r || rate(x.w); return r ? x.v / r : 0 };
  const holen = async q => { const c = new AbortController(), t = setTimeout(() => c.abort(), 6000); try { const r = await fetch(FX + q, { signal: c.signal }); if (!r.ok) throw 0; return Object.fromEntries((await r.json()).map(x => [x.quote, x.rate])) } finally { clearTimeout(t) } };
  const kursAm = async (w, d) => { if (w == 'EUR') return 1; if (d >= T() && fx.d == T()) return rate(w); try { return (await holen(`&quotes=${w}&date=${d > T() ? T() : d}`))[w] || 0 } catch { return 0 } };
  const rows = () => S.all('geld:').sort((a, b) => a.d.localeCompare(b.d) || a.c - b.c), kontos = () => [...STD.map(([i, n], c) => ({ id: 'konto:' + i, n, w: 'EUR', c, ...S.get('konto:' + i) })), ...S.all('konto:').filter(k => !STD.some(([i]) => 'konto:' + i == k.id))].filter(k => !k.weg).sort((a, b) => a.c - b.c), hatStand = (k, R) => R.some(x => x.y == 'stand' && x.a == k.id);
  const kn = s => S.get('kurs:' + s)?.n || ALLE.find(e => e[0] == s)?.[1] || s;
  const preis = (s, d, R = rows()) => { const K = S.get('kurs:' + s) || {}, P = { ...K.p, ...K.m }, k = Object.keys(P).sort(), x = k.filter(q => q <= d).at(-1); if (x) return { v: P[x], d: x }; const b = R.filter(r => r.s == s && r.q && r.v && r.y != 'start' && r.d <= d).at(-1); return b ? { v: eur(b) / b.q, d: b.d } : k[0] ? { v: P[k[0]], d: k[0] } : null };
  /* Frühere Tage rechnen mit dem Kurs, der damals gespeichert wurde */
  const kursBis = (w, s, R) => w == 'EUR' ? 1 : s < T() && R.filter(x => x.w == w && x.r && x.d <= s).at(-1)?.r || rate(w);
  const saldo = (k, s = T(), R = rows()) => { let b = null; for (const x of R) if (x.a == k.id && x.d <= s) { if (x.y == 'stand') b = x.v; else if (b != null) b += (x.y == 'ein' || x.y == 'verk' ? 1 : -1) * (x.w == k.w ? x.v : eur(x) * kursBis(k.w, s, R)) } return b ?? 0 };
  const depot = (s = T(), R = rows()) => { const m = new Map(); for (const x of R) if (x.s && x.d <= s) { const p = m.get(x.s) || { s: x.s, q: 0, k: 0 }; if (x.y == 'verk') { p.k *= p.q > x.q ? 1 - x.q / p.q : 0; p.q = Math.max(0, p.q - x.q) } else { p.q += x.q; p.k += x.y == 'start' ? x.q * (preis(x.s, x.d, R)?.v || 0) : eur(x) } m.set(x.s, p) } return [...m.values()].filter(p => p.q > 1e-9).map(p => ({ ...p, w: p.q * (preis(p.s, s, R)?.v || 0) })) };
  const summe = (s = T(), R = rows()) => kontos().reduce((a, k) => { const r = kursBis(k.w, s, R); return a + (r ? saldo(k, s, R) / r : 0) }, 0) + depot(s, R).reduce((a, p) => a + p.w, 0);

  /* Beim Öffnen: Wechselkurse einmal am Tag, Kurse höchstens einmal pro Stunde, fehlende Umrechnungen */
  const frist = u => { const c = new AbortController(), t = setTimeout(() => c.abort(), 8000); return fetch(u, { signal: c.signal }).then(r => { if (!r.ok) throw 0; return r.json() }).finally(() => clearTimeout(t)) };
  const tagVon = ms => { const d = new Date(ms).toISOString().slice(0, 10); return d > T() ? T() : d };
  const auto = s => KRY[s] || s == 'XAU' || ISIN.test(s);
  const verlauf = async (s, von) => {
    if (KRY[s]) { const j = await frist(`https://api.kraken.com/0/public/OHLC?pair=${KRY[s][1]}EUR&interval=1440&since=${Math.floor(new Date(von + 'T00:00:00Z') / 1000) - 1}`), l = Object.entries(j.result || {}).find(([k]) => k != 'last')?.[1]; if (!l?.length) return null; const p = Object.fromEntries(l.map(x => [tagVon(x[0] * 1000), +x[4]])); return { p, d: tagVon(l.at(-1)[0] * 1000), k: +l.at(-1)[4] } }
    if (s == 'XAU') { const l = await frist(`${FX}&quotes=XAU&from=${von}`), p = Object.fromEntries(l.filter(x => x.rate).map(x => [x.date, +(1 / x.rate / 31.1034768).toFixed(4)])), d = Object.keys(p).sort().at(-1); return d ? { p, d, k: p[d] } : null }
    return S.rpc('kurs', { isin: s, von });
  };
  /* Unbekannte ETFs: Länder, Branchen und Firmen über die Datenbankfunktion, alle drei Monate */
  const teile = async s => {
    const K = S.get('kurs:' + s); if (!K || DAT[s] || WIE[s] || !ISIN.test(s) || GOLD.some(g => g[0] == s) || K.xf && dd(K.xf, T()) < 90) return false;
    let j = null; try { j = await S.rpc('anteile', { isin: s }) } catch { return false } if (!j || j.fehler) return false;
    const h = new DOMParser().parseFromString('<table>' + (j.h || '').slice((j.h || '').indexOf('<tr')), 'text/html'), z = e => parseFloat((e?.textContent || '').replace(',', '.')) || 0, l = k => Object.fromEntries([...h.querySelectorAll(`[data-testid="tl_etf-holdings_${k}_value_name"]`)].map(e => [e.textContent.trim(), z(e.closest('tr')?.querySelector(`[data-testid="tl_etf-holdings_${k}_value_percentage"]`))]));
    const x = { t: parseFloat((j.t || '').replace(',', '.')) || 0, l: l('countries'), b: l('sectors'), f: [...h.querySelectorAll('[data-testid="tl_etf-holdings_top-holdings_link_name"]')].map(e => [(e.getAttribute('href') || '').split('/').pop(), e.getAttribute('title') || e.textContent.trim(), z(e.closest('tr')?.querySelector('[data-testid="tl_etf-holdings_top-holdings_value_percentage"]'))]) };
    S.put('kurs:' + s, { ...S.get('kurs:' + s), xf: T(), ...(Object.keys(x.b).length ? { x } : {}) }); return true;
  };
  const load = force => { if (lauf) { nochmal = true; return lauf } lauf = (async () => { let n = false; try { do { nochmal = false; n = await einmal(force) || n } while (nochmal) } finally { lauf = null } return n })(); return lauf };
  const einmal = async force => {
    let neu = false;
      if (fx.d != T() || force) try { fx = { d: T(), r: await holen('') }; neu = true; try { localStorage.setItem('os27.fx', JSON.stringify(fx)) } catch {} } catch {}
      const R = rows(); for (const x of R.filter(x => x.w && x.w != 'EUR' && !x.r).slice(0, 20)) { const r = await kursAm(x.w, x.d); const o = S.get(x.id); if (r && o && !o.r) { S.put(x.id, { ...o, r }); neu = true } }
      err = false;
      for (const p of depot()) {
        const K = S.get('kurs:' + p.s) || {}, jetzt = T() + '.' + Math.floor(Date.now() / 36e5); if (!auto(p.s)) continue; if (await teile(p.s)) neu = true; if (K.f == jetzt && !force) continue;
        const tage = R.filter(r => r.s == p.s).map(r => r.d), von = add(tage.reduce((a, b) => a < b ? a : b), -9), lim = add(T(), -780);
        let j = null; try { j = await verlauf(p.s, von < lim ? lim : von) } catch {}
        if (!j?.k) { err = true; continue }
        const P = { ...K.p }; for (const [d, v] of Object.entries(j.p || {})) if (dd(d, T()) < 12 || D(d).getDay() == 5 || tage.some(t => { const n = dd(d, t); return n >= 0 && n < 6 })) P[d] = v; P[j.d] = j.k;
        S.put('kurs:' + p.s, { ...S.get('kurs:' + p.s), n: kn(p.s), p: P, f: jetzt }); neu = true;
      }
    return neu || err;
  };

  /* ---------- Ansicht ---------- */
  const balk = (A, mx, c = '', lw = 9) => `<div class="ar ${c}" style="--lw:${Math.round(lw * 8.7)}px">${A.map(([k, v]) => `<span>${esc(k)}</span><div><i style="width:${Math.max(2, v / mx * 100)}%"></i></div><b class="n">${rund(v)}</b>`).join('')}</div>`;
  const sel = (id, o, v, l) => `<select id="${id}" data-keep aria-label="${l}">${o.map(([k, n]) => `<option value="${esc(k)}" ${k == v ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select>`;
  const inp = (id, n, x = '') => `<input class="f" id="${id}" data-keep aria-label="${n}" placeholder="${n}" autocomplete="off" ${x}>`, dez = 'inputmode="decimal"';
  const wsel = (id, v = wer) => { const r = Object.keys(fx.r).filter(k => { try { return !VORN.includes(k) && /^[A-WYZ][A-Z]{2}$|^X(OF|AF|CD|PF)$/.test(k) && names.of(k) != k } catch { return false } }).sort(); return `<select id="${id}" data-keep aria-label="Währung">${[...VORN, ...r].map(k => { let n = k; try { n = names.of(k) } catch {} return `<option value="${k}" ${k == v ? 'selected' : ''}>${n && n != k ? `${esc(n)} (${k})` : k}</option>` }).join('')}</select>` };
  const ksel = (id, st = 'main') => { const k = kontos(); return k.length ? sel(id, [...k.map(x => [x.id, x.n]), ['', 'Ohne Konto']], k.some(x => x.id == 'konto:' + st) ? 'konto:' + st : k[0].id, 'Konto') : '' };
  const tag = () => { if (dayT != T()) { day = T(); dayT = T() } return dfeld(day, `id="m-d" data-c="m-d" min="${MIN()}" max="${T()}"`, 'Datum') };
  const MIN = () => C().year - 1 + '-01-01';
  const papier = id => { const own = [...new Set(rows().filter(x => x.s).map(x => x.s))].map(s => [s, kn(s)]), g = (l, o) => { o = o.filter(([s]) => l == 'Meine' || !own.some(x => x[0] == s)); return o.length ? `<optgroup label="${l}">${o.map(([s, n]) => `<option value="${esc(s)}">${esc(n)}</option>`).join('')}</optgroup>` : '' }; return `<div class="r1"><select id="${id}" data-keep aria-label="Wertpapier"><option value="">Was genau?</option>${g('Meine', own)}${g('ETFs', ETF)}${g('Krypto', Object.entries(KRY).map(([k, v]) => [k, v[0]]))}${g('Gold', GOLD)}<optgroup label="Anderes"><option value="*">ISIN oder Name eingeben</option></optgroup></select></div><div class="r1" id="${id}r" hidden>${inp(id + 'n', 'ISIN oder Name')}</div>` };
  const wasIst = id => v(id) == '*' ? v(id + 'n') : v(id);

  /* ---------- Analyse ---------- */
  const infos = s => DAT[s] || (WIE[s] ? { ...DAT[WIE[s][0]], t: WIE[s][1] } : S.get('kurs:' + s)?.x), artVon = s => S.get('kurs:' + s)?.a || (KRY[s] ? 'Krypto' : GOLD.some(g => g[0] == s) ? 'Gold' : infos(s) || /^(IE|LU)/.test(s) && ISIN.test(s) ? 'ETFs' : ISIN.test(s) ? 'Aktien' : 'Anderes');
  function analyse(P) {
    const E = P.filter(p => ['ETFs', 'Aktien'].includes(artVon(p.s))), M = new Map(), plus = (k, w) => w > 0 && M.set(k, (M.get(k) || 0) + w), Z = ana == 'art' ? P : E, sum = Z.reduce((a, p) => a + p.w, 0), REST = ana == 'firma' ? 'Alle anderen' : 'Übrige';
    for (const p of Z) {
      const x = infos(p.s), a = artVon(p.s); if (ana == 'art') { plus(a, p.w); continue }
      let da = 0; const teil = (k, q) => { plus(k, p.w * q / 100); da += q };
      if (a == 'Aktien') { if (ana == 'region') plus(REG[LAND[p.s.slice(0, 2)]] || 'Ohne Angabe', p.w); else if (ana == 'firma') plus(kn(p.s), p.w); else plus('Ohne Angabe', p.w); continue }
      if (ana == 'region') for (const [l, q] of Object.entries(x?.l || {})) teil(REG[l] || REST, q);
      if (ana == 'branche') for (const [b, q] of Object.entries(x?.b || {})) teil(BRA[b] || b, q);
      if (ana == 'firma') for (const [i, n, q] of x?.f || []) teil(kn(i) != i ? kn(i) : n.replace(/[,.]? (Inc|Corp|Corporation|PLC|Ltd|Co|SE|AG|NV|SA)\.?$/i, ''), q);
      if (da < 99.9) plus(x && (ana == 'firma' || da) ? REST : 'Ohne Angabe', p.w * (100 - da) / 100);
    }
    const hinten = k => [REST, 'Ohne Angabe'].includes(k), L = [...M].sort((a, b) => hinten(a[0]) - hinten(b[0]) || b[1] - a[1]), vorn = L.filter(x => !hinten(x[0])), top = vorn.slice(0, 5), rest = vorn.slice(5).reduce((a, x) => a + x[1], 0) + (M.get(REST) || 0), out = [...top, ...(rest > 0 ? [[REST, rest]] : []), ...(M.get('Ohne Angabe') ? [['Ohne Angabe', M.get('Ohne Angabe')]] : [])].map(([k, w], i) => ({ k, w, q: w / sum, c: hinten(k) || k == 'Anderes' ? 6 : ana == 'art' || ana == 'region' ? FARBE[k] || 5 : i + 1 }));
    /* 90 Striche nach Anteil verteilen, jeder Teil bekommt mindestens einen */
    const N = 90, n = out.map(x => Math.max(1, Math.floor(x.q * N))); for (let d = N - n.reduce((a, b) => a + b, 0); d; d -= Math.sign(d)) { const i = out.map((x, j) => [(x.q * N - n[j]) * Math.sign(d), j]).filter(([, j]) => d > 0 || n[j] > 1).sort((a, b) => b[0] - a[0])[0][1]; n[i] += Math.sign(d) }
    const F = out.flatMap((x, i) => Array(n[i]).fill(x.c)), pz = q => (q * 100).toLocaleString('de-DE', { maximumFractionDigits: 1 }) + ' %', g = Z.reduce((a, p) => a + p.w - p.k, 0), k = Z.reduce((a, p) => a + p.k, 0), ko = P.reduce((a, p) => a + p.w * (artVon(p.s) == 'ETFs' && infos(p.s)?.t || 0) / 100, 0);
    return `<section class="p an" id="g-ana"><h2>Investments</h2><div class="tg">${[['art', 'Arten'], ['region', 'Regionen'], ['branche', 'Branchen'], ['firma', 'Firmen']].map(([k, l]) => `<button data-a="m-ana" data-k="${k}" aria-pressed="${ana == k}">${l}</button>`).join('')}</div>
  ${sum > 0 ? `<div class="pie"><figure><svg viewBox="-104 -104 208 208" role="img" aria-label="${esc(out.map(x => x.k + ' ' + pz(x.q)).join(', '))}">${F.map((c, i) => { const t = (i + .5) / N * 2 * Math.PI, s = Math.sin(t), o = -Math.cos(t); return `<line x1="${(74 * s).toFixed(1)}" y1="${(74 * o).toFixed(1)}" x2="${(100 * s).toFixed(1)}" y2="${(100 * o).toFixed(1)}" style="stroke:var(--k${c})"/>` }).join('')}</svg><figcaption class="n">${rund(sum)}<small>${k > 0 ? `${g >= 0 ? '+' : '−'}${pz(Math.abs(g / k))}` : ''}</small></figcaption></figure>
  <div class="anl">${out.map(x => `<div style="--c:var(--k${x.c})"><i></i><span>${esc(x.k)}</span><b class="n">${pz(x.q)}</b><small class="n">${rund(x.w)}</small></div>`).join('')}</div></div>
  ${ana == 'art' ? ko >= 1 ? `<p class="m">ETF-Kosten: rund ${Math.round(ko)} € im Jahr</p>` : '' : `<p class="m">Nur ETFs und Aktien</p>`}` : '<p class="m">Noch keine ETFs oder Aktien.</p>'}</section>`;
  }

  /* ---------- Fixkosten: einmal anlegen, jeden Monat mit einem Tipp bestätigen ---------- */
  const fixe = () => S.all('fix:').sort((a, b) => a.c - b.c), mnt = (d, n) => { const x = D(d + '-01'); x.setMonth(x.getMonth() + n); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}` };
  const faellig = () => { const F = fixe(), M = F.map(x => mnt(x.bis, 1)).sort()[0]; return M && M <= T().slice(0, 7) ? { M, L: F.filter(x => x.bis < M) } : null };
  const letzter = M => M == T().slice(0, 7) ? T() : add(mnt(M, 1) + '-01', -1), wort = M => fd(M + '-01', { month: 'long' });
  const anteil = (x, d) => zahl(stueck[x.id] || '') || (p => p > 0 ? +(eur(x) / p).toFixed(6) : 0)(preis(x.s, d)?.v);
  const fixName = x => x.y == 'kauf' ? kn(x.s) : x.n || x.k || 'Einnahme';
  const fixkarte = () => {
    const F = fixe(), f = faellig(); if (!F.length) return ''; const L = f ? f.L : F, dr = L.filter(x => !ohne.has(x.id) || !f), sum = (l, y) => l.filter(x => (x.y == 'ein') == y).reduce((a, x) => a + eur(x), 0), raus = sum(dr, false), rein = sum(dr, true);
    return `<section class="p" id="g-fix"><div class="hd"><h2>${f ? `Fixkosten ${wort(f.M)}` : 'Fixkosten'}</h2><span class="m n">${raus ? rund(raus) + (f ? '' : ' im Monat') : rein ? '+' + rund(rein) : ''}</span></div>
  <div class="ml">${L.map(x => { const q = f && x.y == 'kauf' ? anteil(x, letzter(f.M)) : 0; return `<div class="fx">${f ? `<button class="ck" role="checkbox" aria-checked="${!ohne.has(x.id)}" aria-label="${esc(fixName(x))} eintragen" data-a="m-fck" data-i="${x.id}">${chk}</button>` : ''}<button data-a="m-open" data-i="${x.id}" aria-expanded="${open == x.id}"><span>${esc(fixName(x))}<small>${x.y == 'kauf' ? q ? (zahl(stueck[x.id] || '') ? '' : 'Etwa ') + menge(+q.toFixed(3), x.s) : f ? 'Stück fehlen' : 'Sparplan' : esc(x.k || 'Einnahme')}</small></span><b class="n">${x.y == 'ein' ? '+' : ''}${geld(x.v, x.w)}</b></button>${open == x.id ? `<div class="md"><label>Betrag in ${x.w}<input class="f" ${dez} data-c="m-fv" data-i="${x.id}" placeholder="${x.v.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}" autocomplete="off"></label>${f && x.y == 'kauf' ? `<label>Stück laut Abrechnung<input class="f" ${dez} data-c="m-fq" data-i="${x.id}" placeholder="${q ? stk(+q.toFixed(3)) : ''}" autocomplete="off"></label>` : ''}<button class="b" data-a="m-del" data-i="${x.id}">Löschen</button></div>` : ''}</div>` }).join('')}</div>
  ${f ? `<div class="mb"><span></span><button class="go" data-a="m-fix">${dr.length ? `Für ${wort(f.M)} eintragen` : `${wort(f.M)} auslassen`}</button></div>` : `<p class="m">${wort(T().slice(0, 7))} ist eingetragen.</p>`}</section>`;
  };
  const buchen = () => {
    const f = faellig(); if (!f) return; const d = letzter(f.M), dr = f.L.filter(x => !ohne.has(x.id)), leerS = dr.find(x => x.y == 'kauf' && !(anteil(x, d) > 0)); if (leerS) { open = leerS.id; return say(`Trag bei ${fixName(leerS)} die Stück ein.`) }
    const alt = f.L.map(({ id, ...x }) => [id, x]), ids = dr.map(({ id, bis, c, ...x }) => { const n = `geld:f${id.slice(4)}-${f.M}`; S.put(n, { ...x, ...(x.y == 'kauf' ? { q: anteil({ ...x, id }, d) } : {}), r: sofort(x.w, d), d, c: Date.now() }); return n });
    for (const [id, x] of alt) S.put(id, { ...x, bis: f.M }); ohne.clear(); stueck = {}; open = '';
    say(dr.length ? `Fixkosten für ${wort(f.M)} eingetragen.` : `${wort(f.M)} ausgelassen.`, () => { ids.forEach(S.del); alt.forEach(([id, x]) => S.put(id, x)) }); nach();
  };
  /* Zuwachs: Vermögen am Ende minus Anfang. Was erst später nachgetragen wurde, zählt nicht als Gewinn. */
  /* Am allerersten Tag zählen nur die Anfangsbestände, Einnahmen und Ausgaben von dort sind schon Veränderung. */
  const bestand = x => x.y == 'start' || x.y == 'stand', roh = (b0, R) => b0 == R[0]?.d ? R.filter(x => x.d != b0 || bestand(x)) : R;
  const anfang = (b0, e, R) => summe(b0, roh(b0, R)) + R.filter(x => x.d > b0 && x.d <= e).reduce((a, x) => a + (x.y == 'start' ? x.q * (preis(x.s, x.d, R)?.v || 0) : x.y == 'stand' && R.find(z => z.y == 'stand' && z.a == x.a) == x ? eur(x) : 0), 0);
  const nachArt = A => [...new Set(A.map(x => x.k || 'Sonstiges'))].map(k => [k, A.filter(x => (x.k || 'Sonstiges') == k).reduce((s, x) => s + eur(x), 0)]).sort((a, b) => b[1] - a[1]);
  const bilanz = (a, e) => {
    const R = rows(), first = R[0]?.d; if (!first || first > e) return null;
    const v = add(a, -1), b0 = first > v ? first : v, M = R.filter(x => x.d >= a && x.d <= e), N = R.filter(x => (x.d > b0 || b0 == first && x.d == first && !bestand(x)) && x.d <= e), su = (L, y) => L.filter(x => x.y == y).reduce((s, x) => s + eur(x), 0), wert = (d, Q = R) => depot(d, Q).reduce((s, p) => s + p.w, 0);
    const bis = summe(e, R), von = anfang(b0, e, R), spar = su(N, 'ein') - su(N, 'aus'), kurse = wert(e) - wert(b0, roh(b0, R)) - su(N, 'kauf') + su(N, 'verk') - N.filter(x => x.y == 'start').reduce((s, x) => s + x.q * (preis(x.s, x.d, R)?.v || 0), 0);
    const je = Array.from({ length: 12 }, (_, i) => { const L = M.filter(x => +x.d.slice(5, 7) == i + 1); return [su(L, 'ein'), su(L, 'aus')] });
    return { von, bis, plus: bis - von, spar, kurse, rest: bis - von - spar - kurse, ein: su(M, 'ein'), aus: su(M, 'aus'), arten: nachArt(M.filter(x => x.y == 'aus')), je, stand: d => d < first ? 0 : summe(d, R) };
  };

  function view() {
    const R = rows(), K = kontos(), P = depot(T(), R).sort((a, b) => b.w - a.w), W = summe(T(), R), first = R[0]?.d, b0 = first && first > Y0() ? first : Y0(), basis = first ? anfang(b0, T(), R) : 0, hat = P.length || K.some(k => hatStand(k, R)), inv = P.reduce((a, p) => a + p.w, 0);
    const kj = K.map(k => ({ k, b: saldo(k, T(), R), da: hatStand(k, R) }));
    const wk = [...Array(53)].map((_, i) => add(Y0(), i * 7)), now = Math.max(0, wk.filter(d => d <= T()).length - 1), val = wk.map((d, i) => i == now && T() >= Y0() ? W : d <= T() && first && d >= first ? summe(d, R) : null), mx = Math.max(1, ...val.map(v => v || 0));
    const M = mon || T().slice(0, 7), A = R.filter(x => x.y == 'aus' && x.d.startsWith(M)), sa = A.reduce((s, x) => s + eur(x), 0), EL = R.filter(x => x.y == 'ein' && x.d.startsWith(M)), E = EL.reduce((s, x) => s + eur(x), 0), ea = EL.some(x => x.k) ? nachArt(EL) : [], alle = nachArt(A), arten = alle.length > 5 ? [...alle.slice(0, 4), ['Übrige', alle.slice(4).reduce((s, x) => s + x[1], 0)]] : alle, amx = Math.max(1, ...arten.map(x => x[1])), weg = [...new Set(R.filter(x => x.s && !P.some(p => p.s == x.s)).map(x => x.s))].map(s => ({ s, q: 0, k: 0, w: 0 }));
    const L = R.filter(x => ['aus', 'ein'].includes(x.y) && x.d.startsWith(M)).reverse(), mn = mnt, due = faellig(), lw = Math.max(5, ...[...arten, ...ea].map(x => x[0].length));
    return `<section class="p vm" id="g-vm"><div class="hd"><h2>Vermögen</h2>${hat && basis && T() > b0 ? `<span class="m">${pm(W - basis)} seit ${b0 == Y0() ? '1. Januar' : fd(b0)}</span>` : ''}</div>${hat ? `<div class="big n">${rund(W)}</div>${T() >= Y0() ? `<div class="sk vl" role="img" aria-label="Verlauf im Jahr">${val.map((v, i) => `<i class="${v != null ? 'y' : ''} ${i == now ? 'k' : ''}" ${v != null ? `style="height:${Math.max(6, v / mx * 100)}%" title="${fd(i == now ? T() : wk[i])}: ${rund(v)}"` : ''}></i>`).join('')}</div>` : ''}<div class="spl n"><span>Investiert<b>${rund(inv)}</b></span><span>Cash<b>${rund(W - inv)}</b></span></div>` : `<p class="m">Trag unten bei Konten deine Beträge ein und im Depot deine Wertpapiere. Ab dann rechnet die App mit.</p>`}</section>
  <div class="home"><div class="col">${due ? fixkarte() : ''}<section class="p" id="g-neu"><div class="tg mt">${[['aus', 'Ausgabe'], ['ein', 'Einnahme'], ['kauf', 'Sparplan']].map(([k, n]) => `<button data-a="m-mode" data-k="${k}" aria-pressed="${mode == k}">${n}</button>`).join('')}</div>
  <form class="mf" id="m-add">${mode == 'kauf' ? `${papier('m-s')}<div class="r2">${inp('m-q', 'Stück', dez)}${inp('m-v', 'Betrag', dez)}</div><div class="r2">${wsel('m-w', 'EUR')}${tag()}</div>${K.length ? `<div class="r1">${ksel('m-a', 'verr')}</div>` : ''}` : `<div class="r2">${inp('m-v', 'Betrag', dez)}${wsel('m-w')}</div><div class="r1">${inp('m-n', mode == 'aus' ? 'Wofür?' : 'Woher?')}</div><div class="r2">${sel('m-k', (mode == 'aus' ? ART : EIN).map(a => [a, a]), mode == 'aus' ? 'Essen' : 'Gehalt', 'Kategorie')}${tag()}</div>${K.length ? `<div class="r1">${ksel('m-a')}</div>` : ''}`}<div class="mb"><span id="m-e" class="m" role="status"></span><button type="button" class="b jm" role="checkbox" aria-checked="${jeden}" data-a="m-jeden">${chk}Jeden Monat</button><button class="go">Eintragen</button></div></form></section>${due ? '' : fixkarte()}
  <section class="p" id="g-dep"><div class="hd"><h2>Depot</h2>${plus('depot', 'Wertpapier hinzufügen')}</div>${form == 'depot' ? `<form class="mf" id="m-dep"><p class="m">Was du schon hast. Neue Käufe trägst du als Sparplan ein.</p>${papier('m-bs')}<div class="r2">${inp('m-bq', 'Stück', dez)}<button class="go">Hinzufügen</button></div></form>` : ''}
  ${P.length || weg.length ? `<div class="ml">${[...P, ...weg].map(p => { const x = preis(p.s, T(), R), g = p.w - p.k; return `<div><button data-a="m-open" data-i="${p.s}" aria-expanded="${open == p.s}"><span>${esc(kn(p.s))}<small>${!p.q ? 'Verkauft' : menge(p.q, p.s)}${x && p.q ? `, ${kurs(x.v)}${x.d < add(T(), -5) ? ' am ' + fd(x.d) : ''}` : ''}</small></span><b class="n">${!p.q ? '' : x ? rund(p.w) : 'Kurs fehlt'}${x && p.k > 0 && Math.abs(g) >= .005 ? `<small>${g >= 0 ? '+' : '−'}${Math.abs(g / p.k * 100).toLocaleString('de-DE', { maximumFractionDigits: 1 })} %</small>` : ''}</b></button>${open == p.s ? papierDetail(p, R) : ''}</div>` }).join('')}</div>${err ? '<p class="m">Manche Kurse sind gerade nicht abrufbar. Du siehst den letzten Stand.</p>' : ''}` : form == 'depot' ? '' : '<p class="m">Noch keine Wertpapiere.</p>'}</section></div>
  <div class="col"><section class="p" id="g-mon"><div class="hd"><h2>${fd(M + '-01', { month: 'long' })}</h2><div class="ct"><button data-a="m-mon" data-k="${mn(M, -1)}" aria-label="Monat davor"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14.5 5.5 8 12l6.5 6.5"/></svg></button><button data-a="m-mon" data-k="${mn(M, 1)}" aria-label="Monat danach" ${M >= T().slice(0, 7) ? 'disabled' : ''}><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9.5 5.5 16 12l-6.5 6.5"/></svg></button></div></div>
  <div class="big n">${rund(sa)}<small>ausgegeben</small></div>
  ${arten.length ? balk(arten, amx, '', lw) : ''}${E ? `<p class="m">${rund(E)} eingenommen</p>` : ''}${ea.length ? balk(ea, Math.max(...ea.map(x => x[1])), 'ein', lw) : ''}
  ${L.length ? `<div class="ml">${(all ? L : L.slice(0, 5)).map(x => `<div><button data-a="m-open" data-i="${x.id}" aria-expanded="${open == x.id}"><span>${esc(x.n || x.k || (x.y == 'ein' ? 'Einnahme' : 'Ausgabe'))}<small>${fd(x.d, { day: 'numeric', month: 'short' })}${x.w != 'EUR' ? ', ' + geld(x.v, x.w) : ''}</small></span><b class="n">${x.w != 'EUR' && !x.r && !rate(x.w) ? 'Kurs folgt' : (x.y == 'ein' ? '+' : '') + geld(eur(x))}</b></button>${open == x.id ? `<button class="b" data-a="m-del" data-i="${x.id}">Löschen</button>` : ''}</div>`).join('')}</div>${L.length > 5 ? `<button class="b" data-a="m-all">${all ? 'Weniger' : `Alle ${L.length} zeigen`}</button>` : ''}` : '<p class="m">Noch nichts eingetragen.</p>'}</section><section class="p" id="g-kto"><div class="hd"><h2>Konten</h2>${plus('konto', 'Konto hinzufügen')}</div>${form == 'konto' ? `<form class="mf" id="m-kto"><div class="r1">${inp('m-kn', 'Name')}</div><div class="r2">${inp('m-kv', 'Betrag heute', dez)}${wsel('m-kw', 'EUR')}</div><div class="mb"><span></span><button class="go">Hinzufügen</button></div></form>` : ''}
  ${kj.length ? `<div class="ml">${kj.map(({ k, b, da }) => `<div><button data-a="m-open" data-i="${k.id}" aria-expanded="${open == k.id}"><span>${esc(k.n)}${k.w == 'EUR' ? '' : `<small>${geld(b, k.w)}</small>`}</span><b class="n ${da ? '' : 'offen'}">${!da ? 'Stand eintragen' : rate(k.w) ? geld(b / rate(k.w)) : 'Kurs folgt'}</b></button>${open == k.id ? `<div class="md"><label>${da ? 'Neuer Stand' : 'Stand heute'} in ${k.w}<input class="f" ${dez} data-c="m-st" data-i="${k.id}" value="" placeholder="${b.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}" autocomplete="off"></label><label>Name<input class="f" data-c="m-kname" data-i="${k.id}" value="${esc(k.n)}" autocomplete="off"></label><button class="b" data-a="m-kd" data-i="${k.id}">${sure == k.id ? 'Ja, löschen' : 'Konto löschen'}</button></div>` : ''}</div>`).join('')}</div>` : form == 'konto' ? '' : '<p class="m">Noch keine Konten.</p>'}</section></div>${inv > 0 ? analyse(P) : ''}</div>`;
  }
  const plus = (k, l) => `<div class="ct"><button class="${form == k ? '' : 'pls'}" data-a="m-form" data-k="${k}" aria-label="${form == k ? 'Schließen' : l}" aria-expanded="${form == k}">${form == k ? '×' : '+'}</button></div>`;
  const papierDetail = (p, R) => `<div class="md"><div class="mk">${R.filter(x => x.s == p.s).reverse().map(x => `<div><span>${{ kauf: 'Gekauft', verk: 'Verkauft', start: 'Bestand' }[x.y]}, ${fd(x.d, { day: 'numeric', month: 'short' })}</span><span class="n">${menge(x.q, p.s)}${x.v ? ', ' + geld(x.v, x.w) : ''}</span><button data-a="m-del" data-i="${x.id}" aria-label="Eintrag vom ${fd(x.d)} löschen">×</button></div>`).join('')}</div>
  <label>Name<input class="f" data-c="m-name" data-i="${p.s}" value="${esc(kn(p.s))}" autocomplete="off"></label><label>Art<select data-c="m-art" data-i="${p.s}">${ARTEN.map(a => `<option ${a == artVon(p.s) ? 'selected' : ''}>${a}</option>`).join('')}</select></label>${auto(p.s) && !err ? '' : `<label>Kurs von Hand in Euro<input class="f" ${dez} data-c="m-kurs" data-i="${p.s}" placeholder="${(preis(p.s, T(), R)?.v || 0).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}" autocomplete="off"></label>`}
  ${!p.q ? '' : `<form class="r3" id="m-ver" data-i="${p.s}">${inp('m-vq', 'Stück', dez)}${inp('m-vv', 'Erlös in Euro', dez)}${ksel('m-va', 'verr')}<button class="b">Verkaufen</button></form>`}</div>`;

  /* ---------- Eingaben ---------- */
  const find = t => { t = t.trim(); if (ALLE.some(e => e[0] == t) || S.get('kurs:' + t)) return { s: t, n: kn(t) }; const i = t.toUpperCase().match(ISIN)?.[0]; if (i) { const n = t.replace(new RegExp(i, 'i'), '').replace(/[,()]/g, '').trim(); return { s: i, n } } const e = [...ALLE, ...S.all('kurs:').map(k => [k.id.slice(5), k.n || ''])].find(([, n]) => n.toLowerCase() == t.toLowerCase()); return e ? { s: e[0], n: e[1] } : { s: 'x' + S.uid(), n: t } };
  const merke = ({ s, n }) => { const K = S.get('kurs:' + s); if (!K || (n && !K.n)) S.put('kurs:' + s, { p: {}, m: {}, ...K, n: n || K?.n || ALLE.find(e => e[0] == s)?.[1] || s }) };
  const neu = x => { const id = 'geld:' + S.uid(); S.put(id, { ...x, c: Date.now() }); return id }, v = id => $('#' + id)?.value ?? '', leer = (...i) => i.forEach(q => { const e = $('#' + q); if (e?.matches('select')) e.removeAttribute('data-keep'); else if (e) e.value = '' });
  const nach = () => { load().then(n => { if (n) draw('', true) }) };
  const input = () => {
    for (const i of ['m-s', 'm-bs']) if ($('#' + i)) $('#' + i + 'r').hidden = v(i) != '*';
    const e = $('#m-e'); if (!e) return; const b = zahl(v('m-v')), w = v('m-w'), q = zahl(v('m-q')); let t = '';
    if (b > 0 && w != 'EUR') t = rate(w) ? '= ' + geld(b / rate(w)) : 'Kurs folgt'; if (mode == 'kauf' && b > 0 && q > 0 && rate(w)) t = geld(b / rate(w) / q) + ' pro Stück'; e.textContent = t;
  };
  /* Sofort speichern. Fehlt der Kurs des Tages noch, trägt load() ihn nach. */
  const sofort = (w, d) => w == 'EUR' ? 1 : d == T() && fx.d == d ? rate(w) : 0;
  const monatlich = (x, d) => { if (jeden) S.put('fix:' + S.uid(), { ...x, bis: d.slice(0, 7), c: Date.now() }) };
  const submit = id => {
    if (id == 'm-add') {
      const b = zahl(v('m-v')), w = v('m-w') || 'EUR', d = day || T(), a = v('m-a'), y = mode;
      if (y == 'kauf') {
        const n = wasIst('m-s'), q = zahl(v('m-q')); if (!n.trim()) return say('Welches Wertpapier?'); if (!(q > 0)) return say('Wie viele Stück?'); if (!(b > 0)) return say('Wie viel hast du bezahlt?');
        const p = find(n); leer('m-v', 'm-q', 'm-s', 'm-sn'); merke(p); neu({ y, s: p.s, q, v: b, w, r: sofort(w, d), d, a }); monatlich({ y, s: p.s, v: b, w, a }, d); say(`${menge(q, p.s)} eingetragen.${jeden ? ' Ab jetzt jeden Monat.' : ''}`);
      } else { if (!(b > 0)) return say('Wie viel war es?'); const n = v('m-n').trim(), k = v('m-k'); leer('m-v', 'm-n'); const r = sofort(w, d); neu({ y, v: b, w, r, d, n, a, k }); monatlich({ y, v: b, w, n, a, k }, d); say(jeden ? 'Eingetragen. Ab jetzt jeden Monat.' : w != 'EUR' && r ? `${geld(b, w)} sind ${geld(b / r)}.` : 'Eingetragen.'); mon = d.slice(0, 7) == T().slice(0, 7) ? '' : d.slice(0, 7) }
      jeden = false; day = T(); draw(y == 'kauf' ? '#m-s' : '#m-v'); return nach();
    }
    if (id == 'm-dep') { const n = wasIst('m-bs'), q = zahl(v('m-bq')); if (!n.trim()) return say('Welches Wertpapier?'); if (!(q > 0)) return say('Wie viele Stück?'); const p = find(n); merke(p); neu({ y: 'start', s: p.s, q, d: T() }); leer('m-bs', 'm-bsn', 'm-bq'); if (!auto(p.s)) { open = p.s; form = ''; say('Für dieses Wertpapier trägst du den Kurs von Hand ein.') } draw(form ? '#m-bs' : ''); return nach() }
    if (id == 'm-kto') { const n = v('m-kn').trim(), b = zahl(v('m-kv')), w = v('m-kw') || 'EUR'; if (!n) return say('Wie heißt das Konto?'); if (isNaN(b)) return say('Wie viel ist drauf?'); const i = 'konto:' + S.uid(); S.put(i, { n, w, c: Date.now() }); neu({ y: 'stand', a: i, v: b, w, d: T() }); leer('m-kn', 'm-kv'); form = ''; draw(); return nach() }
    if (id == 'm-ver') { const s = $('#m-ver').dataset.i, q = zahl(v('m-vq')), b = zahl(v('m-vv')), p = depot().find(x => x.s == s); if (!(q > 0) || !(b >= 0)) return say('Trag Stück und Erlös ein.'); if (q > p.q + 1e-9) return say(`Du hast nur ${menge(p.q, s)}.`); const n = neu({ y: 'verk', s, q, v: b, w: 'EUR', r: 1, d: T(), a: v('m-va') }); leer('m-vq', 'm-vv'); say('Verkauf eingetragen.', () => S.del(n)); draw() }
  };
  const change = (c, i, t) => {
    if (c == 'm-d') { day = t && t <= T() && t >= MIN() ? t : T(); dayT = T(); if (t != day) { $('#m-d').value = day; say('Das Datum passt nicht. Es steht wieder auf heute.') } return }
    const n = zahl(t); if (t.trim() && (c == 'm-st' && isNaN(n) || ['m-kurs', 'm-fv', 'm-fq'].includes(c) && !(n > 0))) { say('Das ist kein Betrag.'); return true }
    if (c == 'm-st' && !isNaN(n)) { const k = kontos().find(x => x.id == i); neu({ y: 'stand', a: i, v: n, w: k.w, d: T() }); open = ''; say('Neuer Stand gespeichert.') }
    if (c == 'm-kurs' && n > 0) { const K = S.get('kurs:' + i) || { p: {} }; S.put('kurs:' + i, { ...K, m: { ...K.m, [T()]: n } }); say('Kurs gespeichert.') }
    if (c == 'm-fv' && n > 0) { const { id, ...x } = fixe().find(q => q.id == i); S.put(i, { ...x, v: n }); say('Neuer Betrag gespeichert.') }
    if (c == 'm-fq') stueck[i] = t;
    if (c == 'm-art') S.put('kurs:' + i, { p: {}, m: {}, ...S.get('kurs:' + i), a: t });
    if (c == 'm-kname' && t.trim()) { const { id, ...k } = kontos().find(x => x.id == i); S.put(i, { ...k, n: t.trim() }) }
    if (c == 'm-name' && t.trim()) S.put('kurs:' + i, { p: {}, m: {}, ...S.get('kurs:' + i), n: t.trim() });
    return true;
  };
  const click = (a, { i, k }) => {
    if (a == 'm-ana') ana = k; if (a == 'm-jeden') jeden = !jeden; if (a == 'm-fck') ohne.has(i) ? ohne.delete(i) : ohne.add(i); if (a == 'm-fix') { buchen(); return '' }
    if (a == 'm-mode') { mode = k; leer('m-w', 'm-k', 'm-a', 'm-s') } if (a == 'm-mon') { mon = k == T().slice(0, 7) ? '' : k; all = false; open = '' } if (a == 'm-all') all = !all;
    if (a == 'm-open') { open = open == i ? '' : i; sure = '' } if (a == 'm-form') { form = form == k ? '' : k; return form ? form == 'depot' ? '#m-bs' : '#m-kn' : null }
    if (a == 'm-del') { const o = S.del(i); say('Gelöscht.', () => S.put(i, o)); return '' }
    if (a == 'm-kd') { if (sure != i) { sure = i; return null } sure = ''; open = ''; for (const x of rows()) if (x.a == i) x.y == 'stand' ? S.del(x.id) : 0; STD.some(([n]) => 'konto:' + n == i) ? S.put(i, { weg: 1 }) : S.del(i); say('Konto gelöscht.'); return '' }
    return null;
  };
  return { view, click, change, submit, input, load, bilanz, fix: () => { const f = faellig(); return f ? wort(f.M) : '' }, reset: () => { ohne.clear(); stueck = {}; jeden = false; form = open = mon = ''; all = false } };
};
