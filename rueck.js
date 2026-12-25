/* Rückblick auf einen Monat (2027-01) oder das Jahr (2027): Folien mit bewegten Zahlen und Strichen.
   Rechnet nur aus dem, was schon eingetragen ist. rb:SCHLÜSSEL {d} merkt sich, dass er angesehen wurde. */
export default ({ S, esc, D, fd, add, dd, num, T, C, days, todos, apps, fin, soll, yv, pc, G }) => {
  const $ = s => document.querySelector(s), ruhig = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const de = (v, d = 0) => v.toLocaleString('de-DE', { minimumFractionDigits: d, maximumFractionDigits: d }), ein = (n, a, b) => n == 1 ? a : b;
  const spanne = k => { if (k.length == 4) return [k + '-01-01', k + '-12-31']; const d = D(k + '-01'); d.setMonth(d.getMonth() + 1); d.setDate(0); return [k + '-01', `${k}-${d.getDate()}`] };
  const monat = s => fd(s, { month: 'long' }), davor = k => add(k + '-01', -1).slice(0, 7);

  /* ---------- Zahlen ---------- */
  const zahlen = k => {
    const [a, b] = spanne(k), e = b < T() ? b : T(); if (e < a) return null;
    const M = new Map(days(a, e).map(d => [d.day, d])), g = {}, s = {}, plus = (o, d, v) => { if (v > 0) o[d] = (o[d] || 0) + v };
    for (const [d, x] of M) { plus(g, d, x.g); plus(s, d, x.s) }
    for (const t of todos()) if (t.d >= a && t.d <= e) t.k == 'gmat' ? plus(g, t.d, t.v || 1) : t.k == 'sport' ? plus(s, t.d, t.v || 1) : 0;
    const L = Array.from({ length: dd(a, e) + 1 }, (_, i) => { const d = add(a, i), x = M.get(d); return { d, v: x?.q ? Math.round(x.p / x.q * 100) : null, h: x?.h || [], g: g[d] || 0, s: s[d] || 0 } });
    const A = apps().filter(r => r.date >= a && r.date <= e), sum = f => L.reduce((n, x) => n + x[f], 0);
    return { a, b: e, L, n: L.length, da: L.filter(x => x.v != null).length, won: L.filter(x => x.v >= 70).length, g: sum('g'), s: sum('s'), A, H: C().habits.map((_, j) => L.filter(x => x.h[j]).length), m: G.bilanz(a, e) };
  };
  const inMonaten = (L, f) => Array.from({ length: 12 }, (_, i) => L.filter(x => +x.d.slice(5, 7) == i + 1).reduce((n, x) => n + f(x), 0));
  const inWochen = (L, f) => { const W = []; for (const x of L) { if (!W.length || (D(x.d).getDay() + 6) % 7 == 0) W.push(0); W[W.length - 1] += f(x) } return W };

  /* ---------- Hinweise: nur, wenn genug Tage dahinterstehen ---------- */
  const TAG = ['montags', 'dienstags', 'mittwochs', 'donnerstags', 'freitags', 'samstags', 'sonntags'], gross = s => s[0].toUpperCase() + s.slice(1);
  const hinweise = (k, x, v) => {
    const o = [], voll = x.L.filter(q => q.v != null), jahr = k.length == 4, g = C().gmat;
    if (!jahr && !fin('gmat') && T() < g.b) {
      const lern = (a, b) => { let n = 0; for (let d = a; d <= b; d = add(d, 1)) if (d >= g.a && d <= g.b && !(d >= g.pa && d <= g.pb)) n++; return n }, rest = soll('gmat') - yv('gmat'), t = lern(T(), g.b), w = lern(x.a, x.b);
      if (rest > 0 && t >= 7 && w >= 7) { const br = Math.ceil(rest / t * 7), war = Math.round(x.g / w * 7); o.push(br > war ? `Für den GMAT brauchst du ab jetzt <b>${br} Stunden</b> pro Woche. Im ${monat(x.a)} waren es ${war}.` : `Beim GMAT reichen ab jetzt <b>${br} Stunden</b> pro Woche. Im ${monat(x.a)} waren es ${war}.`) }
    }
    const sj = C().habits.findIndex(h => /schlaf/i.test(h));
    if (sj > 0) { const mit = voll.filter(q => q.h[sj]), ohne = voll.filter(q => !q.h[sj]), q = l => Math.round(l.filter(z => z.h[0]).length / l.length * 100); if (mit.length >= 5 && ohne.length >= 5 && q(mit) - q(ohne) >= 15) o.push(`Mit 7 Stunden Schlaf hast du den Frog an <b>${q(mit)} %</b> der Tage geschafft, sonst an ${q(ohne)} %.`) }
    const wt = TAG.map((n, i) => { const l = voll.filter(q => (D(q.d).getDay() + 6) % 7 == i); return { n, z: l.length, w: l.filter(q => q.v >= 70).length } }).filter(q => q.z >= 4).sort((a, b) => a.w / a.z - b.w / b.z)[0], quote = voll.filter(q => q.v >= 70).length / (voll.length || 1);
    if (wt && quote - wt.w / wt.z >= .25) o.push(`${gross(wt.n)} hast du nur <b>${wt.w} von ${wt.z}</b> Tagen gewonnen. Nimm dir da einen kleineren Frog vor.`);
    const K = new Map(); for (const r of apps()) if (r.ch && r.date <= x.b) { const q = K.get(r.ch) || [0, 0]; q[1]++; if (r.stage > 0 || ['Offer', 'Signed'].includes(r.out)) q[0]++; K.set(r.ch, q) }
    const kl = [...K].filter(([, q]) => q[1] >= 8).sort((a, b) => b[1][0] / b[1][1] - a[1][0] / a[1][1]); if (!fin('bew') && kl.length > 1) { const [p, q] = [kl[0], kl.at(-1)]; if (p[1][0] / p[1][1] - q[1][0] / q[1][1] >= .1) o.push(`Bewerbungen über ${esc(p[0])} bringen dich weiter: <b>${p[1][0]} von ${p[1][1]}</b>. Über ${esc(q[0])} sind es ${q[1][0]} von ${q[1][1]}.`) }
    if (!jahr && x.m && v?.m) { const j = x.m.arten.map(([n, z]) => [n, z - (v.m.arten.find(q => q[0] == n)?.[1] || 0), z]).filter(q => q[1] >= 50 && q[1] >= (q[2] - q[1]) * .3).sort((a, b) => b[1] - a[1])[0]; if (j) o.push(`Für ${esc(j[0])} hast du <b>${de(j[1])} € mehr</b> ausgegeben als im ${monat(v.a)}.`) }
    return o.slice(0, 3);
  };

  /* ---------- Folien ---------- */
  const zahl = (v, { d = 0, vor = '', nach = '' } = {}) => { const t = vor + de(v, d) + nach; return `<div class="rz n" style="--l:${Math.max(2.4, t.length)}" aria-label="${t}"><span aria-hidden="true">${vor}<b data-z="${v}" data-d="${d}">${de(v, d)}</b>${nach}</span></div>` };
  const balken = (W, lab) => { const mx = Math.max(...W, 1e-9), t = W.indexOf(mx); return `<div class="rs ${W.length > 20 ? 'eng' : ''}" aria-hidden="true">${W.map((w, i) => `<span><i class="${i == t ? 'top' : ''}" style="--i:${i};height:${w ? Math.max(9, w / mx * 100) : 3}%;${w ? '' : 'opacity:.3'}"></i>${lab ? `<small>${lab[i]}</small>` : ''}</span>`).join('')}</div>` };
  const reihen = (R, f = String) => { const mx = Math.max(...R.map(r => r[1]), 1e-9); return `<div class="rr">${R.map(([n, v, c], i) => `<div style="--i:${i};${c ? `--c:${c}` : ''}"><span>${esc(n)}</span><b class="n">${f(v)}</b><i style="width:${Math.max(2, v / mx * 100)}%"></i></div>`).join('')}</div>` };
  const strahlen = (L, jahr) => `<svg viewBox="-300 -300 600 600" aria-hidden="true">${L.map((x, i) => { const t = (i + .5) / L.length * 2 * Math.PI, r = 172, q = r + (x.v == null ? 12 : 22 + x.v), p = z => `${(z * Math.sin(t)).toFixed(1)},${(-z * Math.cos(t)).toFixed(1)}`; return `<path pathLength="1" class="${x.v >= 70 ? 'y' : ''}" style="--i:${jahr ? (i / 6).toFixed(1) : i};${jahr ? `--c:${pc(C().phases.find(p => x.d >= p.a && x.d <= p.b)?.k)};stroke-width:2.2` : ''}" d="M${p(r)}L${p(q)}"/>` }).join('')}</svg>`;
  const J = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'], mehr = (a, b, w) => a == b ? `Genauso viel wie im ${w}` : `${num(Math.abs(a - b))} ${a > b ? 'mehr' : 'weniger'} als im ${w}`;
  const folien = k => {
    const x = zahlen(k), jahr = k.length == 4, v0 = jahr ? null : zahlen(davor(k)), v = v0?.da >= 5 ? v0 : null, vm = v && monat(v.a), o = [], name = jahr ? k : monat(x.a), an = jahr ? 'im Jahr' : `im ${name}`;
    const wm = jahr && inMonaten(x.L, q => q.v >= 70 ? 1 : 0), bm = jahr && wm.indexOf(Math.max(...wm));
    o.push({ c: '--k1', h: `<h2>Dein ${jahr ? 'Jahr ' : ''}${name}</h2><div class="ra">${strahlen(x.L, jahr)}<div>${zahl(x.won)}<p>von ${x.n} Tagen<br>gewonnen</p></div></div><p class="rl">${jahr ? `Dein bester Monat: ${monat(`${k}-${String(bm + 1).padStart(2, '0')}-01`)} mit ${wm[bm]} Tagen` : v ? mehr(x.won, v.won, vm) : '&nbsp;'}</p>` });
    if (x.g > 0) { const t = x.L.reduce((a, b) => b.g > a.g ? b : a), z = fin('gmat'), da = z && z.d >= x.a && z.d <= x.b; o.push({ c: '--gmat', h: `<h2>GMAT</h2>${zahl(x.g, { d: x.g % 1 ? 1 : 0 })}<p>${ein(x.g, 'Stunde', 'Stunden')} gelernt</p>${balken(jahr ? inMonaten(x.L, q => q.g) : x.L.map(q => q.g), jahr && J)}<p class="rl">${da ? `${z.v} geschafft am ${fd(z.d)}` : `Längster Tag: ${fd(t.d, { weekday: 'long', day: 'numeric', month: 'long' })} mit ${num(t.g)} ${ein(t.g, 'Stunde', 'Stunden')}`}</p>` }) }
    if (x.s > 0) o.push({ c: '--sport', h: `<h2>Sport</h2>${zahl(x.s)}<p>${ein(x.s, 'Einheit', 'Einheiten')}</p>${balken(jahr ? inMonaten(x.L, q => q.s) : inWochen(x.L, q => q.s), jahr ? J : inWochen(x.L, () => 0).map((_, i) => `${i + 1}. Woche`))}<p class="rl">${de(x.s / x.n * 7, 1)} pro Woche${v ? `, ${mehr(x.s, v.s, vm).replace(/^G/, 'g')}` : ''}</p>` });
    if (x.A.length) { const z = f => x.A.filter(f).length, u = x.A.filter(r => r.out == 'Signed'), R = [['Online-Tests', z(r => r.stage == 1 || r.stage == 2)], ['Interviews', z(r => r.stage > 2)], ['Angebote', z(r => ['Offer', 'Signed'].includes(r.out))], ['Absagen', z(r => r.out == 'Rejected')]].filter(r => r[1]); o.push({ c: '--bew', h: `<h2>Praktika</h2>${zahl(x.A.length)}<p>${ein(x.A.length, 'Bewerbung', 'Bewerbungen')} verschickt</p>${R.length ? reihen(R) : ''}<p class="rl">${u.length ? `Unterschrieben: ${esc(u.map(r => r.co).join(' und '))}` : R.length ? '' : 'Noch keine Antworten'}</p>` }) }
    if (x.H.some(Boolean)) o.push({ c: '--p1', h: `<h2>Routinen</h2><div class="ro">${C().habits.map((n, j) => `<div><p><span>${esc(n)}</span><b class="n"><span data-z="${x.H[j]}">${x.H[j]}</span> <small>von ${x.n}</small></b></p><div aria-hidden="true">${(jahr ? Array.from({ length: 52 }, (_, i) => i < x.H[j] / x.n * 52) : x.L.map(q => q.h[j])).map((y, i) => `<i class="${y ? 'y' : ''}" style="--i:${i + j * 6}"></i>`).join('')}</div></div>`).join('')}</div>` });
    if (x.m && (x.m.plus || x.m.aus)) { const p = Math.round(x.m.plus); o.push({ c: '--p3', h: `<h2>Geld</h2>${p ? zahl(Math.abs(p), { vor: p > 0 ? '+' : '−', nach: ' €' }) : zahl(Math.round(x.m.aus), { nach: ' €' })}<p>${p ? `Vermögen ${an}` : `ausgegeben ${an}`}</p>${x.m.arten.length ? reihen(x.m.arten.slice(0, 4), q => de(q) + ' €') : ''}<p class="rl">${p && x.m.aus ? `${de(x.m.aus)} € ausgegeben` : ''}</p>` }) }
    if (jahr) { const P = new Map(); for (const p of C().phases) { const e = p.b < x.b ? p.b : x.b; if (e >= p.a) { const q = P.get(p.n) || [p.n, 0, pc(p.k)]; q[1] += dd(p.a, e) + 1; P.set(p.n, q) } } o.push({ c: '--p2', h: `<h2>Wo du warst</h2>${reihen([...P.values()], q => `${q} ${ein(q, 'Tag', 'Tage')}`)}` }) }
    const H = hinweise(k, x, v); if (H.length) o.push({ c: '--gmat', t: 6 + H.length * 4, h: `<h2>Für ${jahr ? +k + 1 : 'den ' + monat(add(x.b, 1))}</h2><div class="rh">${H.map((t, i) => `<p style="--i:${i}">${t}</p>`).join('')}</div>` });
    if (jahr) { const z = fin('gmat'), un = apps().filter(r => r.out == 'Signed').length; o.push({ c: '--k1', h: `<h2>${k}</h2><div class="ra klein">${strahlen(x.L, 1)}</div><div class="rg">${[[x.won, 'Tage gewonnen'], [z ? z.v : num(x.g), z ? 'GMAT' : 'Stunden GMAT'], [x.s, 'Einheiten Sport'], [apps().length, 'Bewerbungen'], [un, ein(un, 'Vertrag', 'Verträge')], [x.H[1], 'Tage ohne Alkohol']].map(([a, b], i) => `<div style="--i:${i}"><b class="n">${a}</b><span>${b}</span></div>`).join('')}</div>` }) }
    return o;
  };

  /* ---------- Wann gibt es was? ---------- */
  const jahrK = () => String(C().year), genug = k => (zahlen(k)?.da || 0) >= 5;
  const liste = () => { const o = []; for (let m = 1; m <= 12; m++) { const k = `${jahrK()}-${String(m).padStart(2, '0')}`; if (spanne(k)[1] < T() && genug(k)) o.push(k) } if (T() >= jahrK() + '-12-31' && genug(jahrK())) o.push(jahrK()); return o };
  /* Neu ist der letzte Monat eine Woche lang, das Jahr ab dem 31. Dezember zwei Wochen lang */
  const neu = () => { const k = liste().at(-1); return k && !S.get('rb:' + k) && dd(spanne(k)[1], T()) <= (k.length == 4 ? 14 : 7) ? k : '' };
  const titel = k => k.length == 4 ? 'Dein Jahr ' + k : 'Dein ' + monat(k + '-01');

  /* ---------- Abspielen ---------- */
  let F = [], n = 0, key = '', raf = 0, halt = 0, von = null;
  const zeig = i => {
    n = i; const f = F[n], e = $('#rb'), last = n == F.length - 1; e.style.setProperty('--c', `var(${f.c})`); e.classList.remove('halt');
    e.innerHTML = `<div class="rp" aria-hidden="true">${F.map((_, j) => `<i class="${j < n ? 'y' : j == n ? last || ruhig ? 'y' : 'l' : ''}" style="--t:${f.t || 8}s"></i>`).join('')}</div><section class="rf" aria-live="polite">${f.h}</section><button class="rn l" data-a="r-back" aria-label="Zurück" ${n ? '' : 'disabled'}></button><button class="rn r" data-a="r-next" aria-label="${last ? 'Fertig' : 'Weiter'}"></button><button class="rx" data-a="r-zu" aria-label="Schließen">×</button>${last ? '<button class="go" data-a="r-zu">Fertig</button>' : ''}`;
    e.querySelector('.rp .l')?.addEventListener('animationend', () => zeig(n + 1), { once: true }); e.querySelector('.rn.r').focus({ preventScroll: true });
    cancelAnimationFrame(raf); if (ruhig) return; const Z = [...e.querySelectorAll('[data-z]')], t0 = performance.now() + 200, lauf = t => { const q = Math.max(0, Math.min(1, (t - t0) / 1100)), w = 1 - (1 - q) ** 4; for (const z of Z) z.textContent = de(+z.dataset.z * w, q < 1 && !+z.dataset.d ? 0 : +z.dataset.d || 0); if (q < 1) raf = requestAnimationFrame(lauf) }; raf = requestAnimationFrame(lauf);
  };
  const auf = k => { F = folien(k); if (!F.length) return; key = k; von = document.activeElement; $('#rb').setAttribute('aria-label', titel(k)); $('#rb').hidden = false; document.documentElement.style.overflow = 'hidden'; zeig(0) };
  const zu = () => { cancelAnimationFrame(raf); $('#rb').hidden = true; $('#rb').innerHTML = ''; document.documentElement.style.overflow = ''; if (!S.get('rb:' + key)) S.put('rb:' + key, { d: T() }); return von?.dataset?.k ? `[data-a="r-open"][data-k="${von.dataset.k}"]` : '' };
  /* Gedrückt halten pausiert */
  $('#rb').addEventListener('pointerdown', () => { halt = performance.now(); $('#rb').classList.add('halt') }); for (const e of ['pointerup', 'pointercancel']) $('#rb').addEventListener(e, () => { $('#rb').classList.remove('halt'); halt = performance.now() - halt });
  const click = (a, k) => {
    if (a == 'r-open') { auf(k); return null } if (a == 'r-zu') return zu(); const lang = halt > 350 && halt < 6e4; halt = 0; if (lang) return null;
    if (a == 'r-back') { if (n) zeig(n - 1); return null } if (n < F.length - 1) { zeig(n + 1); return null } return zu();
  };
  return { liste, neu, titel, click, offen: () => !$('#rb').hidden };
};
