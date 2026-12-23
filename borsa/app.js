import { createChart, LineSeries, AreaSeries, CandlestickSeries, createSeriesMarkers } from './vendor/lightweight-charts.js';
import * as E from './engine.js';
import { CORE, STOCK, UNIVERSE, BYSYM, DIP } from './universe.js';
import { feed, init, hours, fives, stream, sync, poll, deep, px, fx, news, nowS } from './feeds.js';

const $ = id => document.getElementById(id), now = nowS;
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const nf = (x, d = 2) => x.toLocaleString('tr-TR', { minimumFractionDigits: d, maximumFractionDigits: d });
const tl = x => nf(x) + ' TL', sg = x => x > 0 ? '+' : x < 0 ? '−' : '';
const stl = x => sg(x) + nf(Math.abs(x)) + ' TL', pct = (x, d = 2) => sg(x) + '%' + nf(Math.abs(x) * 100, d);
const cls = x => x > 0.00004 ? 'up' : x < -0.00004 ? 'down' : '';
const price = x => nf(x, x >= 1000 ? 2 : x >= 10 ? 3 : 4) + ' $';
const TZ = { timeZone: 'Europe/Istanbul' }, day = t => new Date((t + 10800) * 1000).toISOString().slice(0, 10);
const hm = (t, s) => new Date(t * 1000).toLocaleTimeString('tr-TR', { ...TZ, hour: '2-digit', minute: '2-digit', ...(s && { second: '2-digit' }) });
const dhm = t => day(t) === day(now()) ? hm(t) : new Date(t * 1000).toLocaleString('tr-TR', { ...TZ, day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const code = s => BYSYM[s]?.code ?? s, css = v => { const e = document.createElement('i'); e.style.color = `var(${v})`; document.body.append(e); const c = getComputedStyle(e).color; e.remove(); return c; };

// ---- kayıt ----
const KEY = 'borsa-pilotu-2', ARC = 'borsa-pilotu-arsiv', OLD = 'borsa-pilotu-1';
const load = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
let run = load(KEY), archive = load(ARC) ?? [], ready = false, leader = false, away = '', sec = [], ranks = [], lastSave = 0, orders = -1, caught = true;
const FXT = () => fx() ?? run?.lastFx ?? run?.fx;
const save = () => { if (!leader || !run) return; lastSave = Date.now(); run.lastFx = FXT(); if (run.curve.length > 3000) run.curve = run.curve.filter((_, i, a) => i % 2 === 0 || i > a.length - 300); try { localStorage.setItem(KEY, JSON.stringify(run)); } catch { away = 'Tarayıcı kaydı reddetti; sayfa kapanırsa ilerleme kaybolabilir.'; } };

// ---- grafikler ----
const charts = new Set();
function mk(el, secs) {
  const c = createChart(el, { autoSize: true, handleScroll: { vertTouchDrag: false }, timeScale: { timeVisible: true, secondsVisible: !!secs, minBarSpacing: 0.01 }, localization: { locale: 'tr-TR' } });
  const paint = () => c.applyOptions({ layout: { background: { color: 'transparent' }, textColor: css('--soft'), fontFamily: 'IBM Plex Sans, system-ui, sans-serif', attributionLogo: false }, grid: { vertLines: { visible: false }, horzLines: { color: css('--line') } }, rightPriceScale: { borderVisible: false } });
  paint(); charts.add(paint); c.kill = () => { charts.delete(paint); c.remove(); }; return c;
}
const T = t => t + 10800;
const uniq = (a, k = 1) => { const o = []; for (const [t, v] of a) { const x = { time: T(t), value: v * k }; if (o.length && o.at(-1).time >= x.time) o[o.length - 1].value = x.value; else o.push(x); } return o; };
const nfmt = { type: 'custom', minMove: 0.01, formatter: x => nf(x) };
let eqC, eqS, range = 'live';
function drawEq(all) {
  if (!run) return;
  if (!eqC) { eqC = mk($('eqChart'), true); const c = css('--s1'); eqS = eqC.addSeries(AreaSeries, { lineWidth: 2, lineColor: c, topColor: c.replace('rgb(', 'rgba(').replace(')', ', 0.18)'), bottomColor: 'transparent', priceFormat: nfmt }); all = true; }
  if (range === 'live') { if (all) eqS.setData(uniq(sec)); else if (sec.length) eqS.update({ time: T(sec.at(-1)[0]), value: sec.at(-1)[1] }); if (all || sec.length < 600) eqC.timeScale().fitContent(); }
  else { eqS.setData(uniq(run.curve, FXT())); eqC.timeScale().fitContent(); }
}
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { charts.forEach(f => f()); eqS?.applyOptions({ lineColor: css('--s1') }); });

// ---- çizim ----
function rStatus() {
  const age = feed.last ? Math.round((Date.now() - feed.last) / 1000) : null, ok = age != null && age < 4;
  $('status').innerHTML = `<span class="${ok ? 'ok' : age == null ? '' : 'bad'}">Binance: ${esc(age != null && !ok ? `${age} sn önce` : feed.mode)}</span>` + (feed.rate ? `<span class="ok">saniyede ${feed.rate} fiyat</span>` : '');
}
function rEq() {
  if (!run) return; const f = FXT(), e = E.equity(run, px), v = e * f, d = v - run.tl, g = e / run.capital - 1;
  $('eq').textContent = tl(v); $('pl').className = 'pl ' + cls(d / run.tl); $('pl').textContent = `${stl(d)} (${pct(d / run.tl)}) ${Math.abs(d) < 0.005 ? '' : d > 0 ? 'kâr' : 'zarar'}`;
  const st = E.stats(run), cash = Object.values(run.sl).reduce((a, s) => a + s.cash, 0);
  $('stats').innerHTML = [['Başlangıç', tl(run.tl)], ['Al-sat kazancı (dolar bazında)', pct(g), cls(g)], ['Dolar/TL etkisi', stl(d - (e - run.capital) * run.fx)], ['Bekleyen nakit', tl(cash * f)], ['Yatırımda', tl((e - cash) * f)], ['Ödenen komisyon', tl(run.feesPaid * f)], ['En büyük düşüş', '%' + nf(run.maxDD * 100)], ['Emir', run.orders + (st.n ? `, satışların %${Math.round(st.win * 100)}'i kârlı` : '')]].map(([a, b, c]) => `<div><dt>${a}</dt><dd class="${c ?? ''}">${b}</dd></div>`).join('');
  for (const q of E.positions(run)) { const el = document.querySelector(`[data-q="${q.sl}-${q.s}"]`); if (!el) continue; const n = q.qty * (px(q.s, 0) ?? q.last), x = n - q.cost; el.className = 'n ' + cls(x / q.cost); el.innerHTML = `${stl(x * f)}<small>${pct(x / q.cost)}</small>`; }
  $('now').textContent = nowText();
}
const mmss = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
function nowText() {
  if (run.halted) return 'Kayıp sigortası attı. Sistem alım yapmıyor; bitirip yeni deneme başlatabilirsiniz.';
  const t = now(), a = [];
  if (run.sl.trend) { const H = feed.data.H.BTCUSDT, i = H ? H.n - 1 : -1, m = i >= E.TREND.ma ? (H.cs[i + 1] - H.cs[i + 1 - E.TREND.ma]) / E.TREND.ma : null, open = E.gate(feed.data.H, 'BTCUSDT', t);
    a.push(m && !open ? `Güç takibi beklemede: Bitcoin 50 günlük ortalamasının %${nf((1 - H.c[i] / m) * 100, 1)} altında. O zamana kadar yalnız altın alınabilir.` : `Güç takibi açık. Yeni karar ${mmss(3600 - t % 3600)} sonra.`); }
  if (run.sl.dip) { const z = DIP.map(s => [s, E.shock(feed.data.M[s], t, px(s, 0))]).filter(x => x[1] != null).sort((x, y) => x[1] - y[1])[0]; a.push(z ? `Dip avcısı −${E.DIPR.z} gücünde bir düşüş arıyor, en yakını ${code(z[0])} ${nf(z[1], 1).replace('-', '−')}. Yeni kontrol ${mmss(300 - t % 300)} sonra.` : 'Dip avcısı veri bekliyor.'); }
  return a.join(' ');
}
function rRun() {
  $('setup').hidden = !!run; $('dash').hidden = !run; if (!run) return; const f = FXT(), q = E.positions(run);
  $('positions').innerHTML = q.length ? `<table><thead><tr><th>Varlık</th><th class="n opt">Alış</th><th class="n">Şimdi</th><th class="n">Kâr/zarar</th></tr></thead><tbody>${q.map(p => `<tr><td><button class="lnk" data-s="${p.s}">${code(p.s)}</button><small>${tl(p.cost * f)}, ${dhm(p.t)}</small></td><td class="n opt">${price(p.avg)}</td><td class="n" data-p="${p.s}"></td><td class="n" data-q="${p.sl}-${p.s}"></td></tr>`).join('')}</tbody></table>` : '<p class="empty">Şu an elde varlık yok, para nakitte bekliyor.</p>';
  $('log').innerHTML = [...run.log].reverse().slice(0, 120).map(l => `<li><time>${day(l.t) === day(now()) ? hm(l.t, 1) : dhm(l.t)}</time><span>${esc(l.msg)}${l.pnl != null ? ` <b class="${cls(l.pnl)}">${stl(l.pnl * f)}</b>` : l.usd ? ` <b>${tl(l.usd * f)}</b>` : ''}</span></li>`).join('');
  $('trades').innerHTML = run.trades.length ? `<table><thead><tr><th>Varlık</th><th class="opt">Alış</th><th>Satış</th><th class="opt">Neden</th><th class="n">Kâr/zarar</th></tr></thead><tbody>${[...run.trades].reverse().slice(0, 100).map(x => `<tr><td><b>${code(x.s)}</b><small>${E.STRATS[x.k]}</small></td><td class="opt">${price(x.in)}<small>${dhm(x.t0)}</small></td><td>${price(x.out)}<small>${dhm(x.t1)}</small></td><td class="opt">${esc(x.why)}</td><td class="n ${cls(x.pnl / x.cost)}">${stl(x.pnl * f)}<small>${pct(x.pnl / x.cost)}</small></td></tr>`).join('')}</tbody></table>` : '<p class="empty">Henüz satış yapılmadı.</p>';
  rEq(); tickPrices(true); drawEq(true);
}
const syms = () => run?.syms ?? [...CORE, ...($('stock').checked ? STOCK : [])].map(u => u.s);
function rScan() {
  const t = now(), dummy = run?.sl.trend ? run : E.newRun({ capital: 1, strat: 'trend', profile: 'mid', syms: syms(), t }); ranks = E.rank(dummy, feed.data.H, t);
  $('scan').innerHTML = `<table><thead><tr><th>Varlık</th><th class="n">Fiyat</th><th class="n">24 saat</th><th class="n">14 gün gücü</th><th class="n opt">Bu saat</th><th class="opt">Durum</th></tr></thead><tbody>${ranks.map(r => `<tr data-s="${r.s}"><td><button class="lnk" data-s="${r.s}">${code(r.s)}</button><small>${esc(BYSYM[r.s].name)}</small></td><td class="n" data-p="${r.s}"></td><td class="n" data-c="${r.s}"></td><td class="n">${r.z == null ? '–' : sg(r.z) + nf(Math.abs(r.z), 1)}</td><td class="n opt" data-z="${r.s}"></td><td class="opt">${r.z == null ? 'geçmişi kısa' : r.w ? `hedef pay %${Math.round(r.w * 100)}` : !r.gate ? 'filtre kapalı' : r.z <= E.TREND.minZ ? 'güçsüz' : 'ilk 4 dışında'}</td></tr>`).join('')}</tbody></table>`;
  tickPrices(true);
}
const shown = {};
function tickPrices(force) {
  for (const el of document.querySelectorAll('[data-p]')) { const s = el.dataset.p, b = feed.book[s]; if (!b) { el.textContent = '–'; continue; } const o = shown[s]; if (!force && o === b.c) { el.classList.remove('fu', 'fd'); continue; } el.textContent = price(b.c); if (!force && o) { el.classList.toggle('fu', b.c > o); el.classList.toggle('fd', b.c < o); } }
  for (const el of document.querySelectorAll('[data-c]')) { const x = feed.book[el.dataset.c]?.ch; el.textContent = x == null ? '–' : pct(x); el.className = 'n ' + cls(x ?? 0); }
  for (const el of document.querySelectorAll('[data-z]')) { const p = feed.data.H[el.dataset.z], c = px(el.dataset.z, 0), x = p?.n && c ? c / p.c[p.n - 1] - 1 : null; el.textContent = x == null ? '–' : pct(x); el.className = 'n opt ' + cls(x ?? 0); }
  for (const s in feed.book) shown[s] = feed.book[s].c;
}
function rNews() { const n = feed.news?.news ?? []; $('news').innerHTML = n.length ? n.slice(0, 60).map(x => `<li><a href="${esc(/^https:/.test(x.url) ? x.url : '#')}" target="_blank" rel="noopener noreferrer">${esc(x.title)}</a><small>${x.s > 0 ? '<span class="up">▲ olumlu</span>, ' : x.s < 0 ? '<span class="down">▼ olumsuz</span>, ' : ''}${esc(x.src)}, ${dhm(x.t)}</small></li>`).join('') : '<li class="empty">Haber henüz gelmedi.</li>'; }
function banner() {
  const m = []; if (ready && feed.last && Date.now() - feed.last > 20000) m.push('Fiyat akışı kesildi; yeniden bağlanana kadar emir verilmiyor.');
  if (ready && !feed.data.H.BTCUSDT) m.push('Binance verisine bu ağdan ulaşılamıyor.');
  if (ready && run && !leader) m.push('Simülasyon başka bir sekmede açık. Bu sekme yalnız izler.'); if (away) m.push(away);
  $('banner').hidden = !m.length; $('banner').textContent = m.join(' ');
}

// ---- saniyelik döngü ----
let lastSec = 0;
function second() {
  const t = now(); if (t === lastSec || !ready) return; lastSec = t;
  if (run && leader && caught && Date.now() - feed.last < 20000 && fx()) {
    if (t - run.lastT > 900) { catchUp(); return; }
    if (t > run.lastT) { const e = E.live(run, feed.data, t, px); sec.push([t, e * FXT()]); if (sec.length > 1800) sec = sec.slice(-1500); }
    if (run.orders !== orders) { orders = run.orders; save(); rRun(); rScan(); } else { rEq(); if (range === 'live') drawEq(); }
    if (Date.now() - lastSave > 10000) save();
  } else rEq();
  if (!document.hidden) tickPrices(); rStatus(); banner();
}
async function catchUp() { // sayfa kapalıyken geçen süreyi gerçek mumlarla oyna
  caught = false;
  try {
    const gap = now() - run.lastT, n0 = run.orders;
    if (gap > 12 * 3600) await deep(run.syms, run.lastT); else await Promise.all([hours(run.syms), fives()]);
    E.replay(run, feed.data, Math.floor(now() / E.M5) * E.M5); run.lastT = now() - 1; run.h1 = Math.min(run.h1, Math.floor(now() / E.H1) * E.H1);
    away = `Siz yokken geçen ${gap > 5400 ? Math.round(gap / 3600) + ' saat' : Math.round(gap / 60) + ' dakika'} gerçek fiyatlarla tamamlandı: ${run.orders - n0} emir.`; sec = []; save(); rRun(); rScan();
  } catch (e) { away = 'Geçen süre tamamlanamadı, yeniden denenecek: ' + e.message; await new Promise(r => setTimeout(r, 10000)); } finally { caught = true; }
}
setInterval(second, 500);
setInterval(() => poll(second), 2000);
setInterval(() => sync().catch(() => {}), 60000);
// Mum kapanışlarında geçmişi tazele: her 5 dakikada ve saat başında
let doneM = 0, doneH = 0, pulling = false;
setInterval(async () => {
  if (!ready || pulling) return; const t = now() - 2, m = Math.floor(t / 300), h = Math.floor(t / 3600); if (m === doneM && h === doneH) return; pulling = true;
  try { if (m !== doneM && !(await fives())) doneM = m; if (h !== doneH && (await hours(syms())) < 3) { doneH = h; rScan(); } if (m % 6 === 0) { await news(); rNews(); } } finally { pulling = false; }
}, 1500);

// ---- kurulum ----
const form = () => ({ tl: +$('capital').value, strat: document.querySelector('[name=strat]:checked').value, profile: document.querySelector('[name=profile]:checked').value, fee: $('bnb').checked ? 0.00075 : 0.001 });
const NOTE = { mix: 'Paranın yarısı güç takibine, yarısı dip avcısına ayrılır. Son 1 yıl testinde +%4,3.', trend: 'Bitcoin yükseliş dönemindeyken son 14 günün en güçlü 4 varlığını tutar, saat başı günceller. Son 1 yıl testinde +%9,4. Piyasa düşerken haftalarca bekleyebilir.', dip: '1 saatte çok sert düşen büyük kriptoyu alır, %2 kârda ya da %4 zararda, en geç 12 saatte satar. En hareketlisi budur ama son 1 yıl testinde yalnız +%1,2.' };
const note = () => { const f = form(), p = E.PROFILES[f.profile]; $('stratNote').textContent = `${NOTE[f.strat]} (Test sonuçları dengeli risk içindir.) Zirveden %${nf(p.maxDD * 100, 0)} kayıpta her şey satılır ve sistem durur.`; };
$('setup').addEventListener('change', async e => { note(); if (e.target.id === 'stock' && ready) { stream(syms(), second); await Promise.all([hours(syms()), sync().catch(() => {})]); rScan(); } }); note();
$('setup').addEventListener('submit', e => {
  e.preventDefault(); const f = form(), a = feed.book.USDTTRY?.a; if (!leader) { away = 'Başka bir sekme açık. Simülasyonu oradan başlatın.'; return banner(); } if (!a) { away = 'Dolar kuru henüz gelmedi, birkaç saniye sonra deneyin.'; return banner(); }
  away = ''; sec = []; orders = -1; const t = now() - 1; run = E.newRun({ ...f, capital: f.tl / a * (1 - f.fee), syms: syms(), t, fx: fx() });
  run.log.push({ t, k: 'info', msg: `${tl(f.tl)} ile başladı: ${E.STRATS[f.strat]}, ${E.PROFILES[f.profile].name.toLocaleLowerCase('tr')}. ${nf(run.capital)} USDT alındı (kur ${nf(a)}).` });
  save(); rRun(); scrollTo({ top: 0 }); second();
});
$('stop').addEventListener('click', () => {
  if (!leader || !run || !confirm('Simülasyon bitirilsin mi? Sonuç şu anki fiyatlarla Denemeler sekmesine kaydedilir.')) return; const s = E.stats(run), eq = E.equity(run, px) * FXT();
  archive.unshift({ id: run.id, start: run.start, end: now(), capital: run.tl, eq, strat: run.strat, profile: run.profile, maxDD: run.maxDD, n: run.orders, win: s.win });
  localStorage.setItem(ARC, JSON.stringify(archive.slice(0, 100))); localStorage.removeItem(KEY); run = null; away = ''; eqC?.kill(); eqC = eqS = null; rRun(); rScan(); rRuns(); banner();
});
$('dash').addEventListener('change', e => { if (e.target.name === 'range') { range = e.target.value; drawEq(true); } });
function rRuns() { $('runs').innerHTML = archive.length ? `<table><thead><tr><th>Dönem</th><th>Ayar</th><th class="n">Sonuç</th><th class="n opt">En büyük düşüş</th><th class="n opt">Emir</th></tr></thead><tbody>${archive.map(a => `<tr><td>${dhm(a.start)}<small>${dhm(a.end)} bitti</small></td><td>${E.STRATS[a.strat] ?? 'Eski sürüm'}<small>${E.PROFILES[a.profile]?.name ?? ''}</small></td><td class="n">${tl(a.eq)}<small class="${cls(a.eq / a.capital - 1)}">${pct(a.eq / a.capital - 1)}</small></td><td class="n opt">%${nf(a.maxDD * 100)}</td><td class="n opt">${a.n}</td></tr>`).join('')}</tbody></table>` : '<p class="empty">Henüz biten deneme yok.</p>'; }
document.querySelector('.tabs').addEventListener('click', e => { const b = e.target.closest('[data-tab]'); if (!b) return; for (const x of document.querySelectorAll('[data-tab]')) { const on = x === b; x.setAttribute('aria-selected', on); $('tab-' + x.dataset.tab).hidden = !on; } });

// ---- geçmiş test ----
let btC;
$('btRun').addEventListener('click', async () => {
  const b = $('btRun'), f = form(), S = CORE.map(u => u.s), end = Math.floor(now() / 3600) * 3600, from = end - $('btDays').value * 86400; b.disabled = true;
  try {
    const bad = await deep(S, from, (i, n) => { $('btMsg').textContent = `Gerçek fiyatlar indiriliyor: ${i}/${n}`; }); if (bad > 3) throw new Error('fiyatların bir kısmı indirilemedi, biraz sonra yeniden deneyin');
    const res = [], cap = f.tl / (feed.book.USDTTRY?.a ?? 50), k = f.tl / cap;
    for (const s of ['trend', 'mix', 'dip']) { $('btMsg').textContent = `${E.STRATS[s]} hesaplanıyor…`; await new Promise(r => setTimeout(r, 20)); res.push(E.replay(E.newRun({ capital: cap, strat: s, profile: f.profile, syms: S, fee: f.fee, t: from }), feed.data, end)); }
    btC?.kill(); $('btChart').hidden = false; btC = mk($('btChart'));
    ['--s1', '--s2', '--s3'].forEach((v, i) => btC.addSeries(LineSeries, { color: css(v), lineWidth: 2, priceLineVisible: false, priceFormat: nfmt }).setData(uniq(res[i].curve, k))); btC.timeScale().fitContent();
    $('btLegend').innerHTML = res.map((r, i) => `<span><i style="background:var(--s${i + 1})"></i>${E.STRATS[r.strat]}</span>`).join('');
    const H = feed.data.H.BTCUSDT, at = t => H.c[E.idx(H.t, t - 3600)], btc = at(end) / at(from) - 1;
    $('btOut').innerHTML = `<table><thead><tr><th>${E.PROFILES[f.profile].name}</th><th class="n">Sonuç</th><th class="n">En büyük düşüş</th><th class="n opt">Emir</th><th class="n opt">Komisyon</th></tr></thead><tbody>${res.map(r => { const e = r.curve.at(-1)[1], g = e / cap - 1; return `<tr><td>${E.STRATS[r.strat]}${r.halted ? '<small>sigorta attı</small>' : ''}</td><td class="n">${tl(e * k)}<small class="${cls(g)}">${pct(g)}</small></td><td class="n">%${nf(r.maxDD * 100)}</td><td class="n opt">${r.orders}</td><td class="n opt">${tl(r.feesPaid * k)}</td></tr>`; }).join('')}<tr><td>Bitcoin alıp beklemek</td><td class="n">${tl(f.tl * (1 + btc))}<small class="${cls(btc)}">${pct(btc)}</small></td><td class="n">–</td><td class="n opt">1</td><td class="n opt">–</td></tr></tbody></table>`;
    $('btMsg').textContent = 'Dolar kurundaki değişim hesaba katılmadı.';
  } catch (e) { $('btMsg').textContent = 'Test tamamlanamadı: ' + e.message; } finally { b.disabled = false; }
});

// ---- varlık ayrıntısı ----
let dC;
function detail(s) {
  const bars = (feed.raw.H[s] ?? []).slice(-500); if (!bars.length) return;
  $('dTitle').textContent = `${code(s)}, ${BYSYM[s].name}`; $('detail').showModal(); dC?.kill(); dC = mk($('dChart'));
  const S = dC.addSeries(CandlestickSeries, { upColor: css('--up'), downColor: css('--down'), wickUpColor: css('--up'), wickDownColor: css('--down'), borderVisible: false, priceFormat: { type: 'custom', minMove: 0.00001, formatter: x => nf(x, x >= 100 ? 2 : 4) } });
  S.setData(bars.map(b => ({ time: T(b[0]), open: b[1], high: b[2], low: b[3], close: b[4] })));
  const m1 = (t, buy) => ({ time: T(Math.floor(t / 3600) * 3600), position: buy ? 'belowBar' : 'aboveBar', color: css('--s1'), shape: buy ? 'arrowUp' : 'arrowDown', text: buy ? 'Alış' : 'Satış' });
  if (run) createSeriesMarkers(S, [...run.trades.filter(x => x.s === s).flatMap(x => [m1(x.t0, 1), m1(x.t1, 0)]), ...E.positions(run).filter(q => q.s === s).map(q => m1(q.t, 1))].filter(x => x.time >= T(bars[0][0])).sort((a, b) => a.time - b.time));
  dC.timeScale().setVisibleLogicalRange({ from: bars.length - 170, to: bars.length + 3 }); const k = feed.book[s];
  $('dBody').innerHTML = `<p class="soft">Saatlik mumlar, Türkiye saati.${k ? ` Alıcı ${price(k.b)}, satıcı ${price(k.a)}, aradaki fark %${nf((k.a / k.b - 1) * 100, 3)}.` : ''}</p>`;
}
document.querySelector('main').addEventListener('click', e => { const x = e.target.closest('[data-s]'); if (x) detail(x.dataset.s); });
$('dClose').addEventListener('click', () => $('detail').close());

// ---- başlat: tek sekme yönetir ----
const got = await new Promise(r => { if (!navigator.locks) return r(true); navigator.locks.request('borsa-pilotu', { ifAvailable: true }, l => { r(!!l); return l ? new Promise(() => {}) : undefined; }); });
if (got) leader = true; else navigator.locks.request('borsa-pilotu', () => { run = load(KEY); leader = true; orders = -1; return new Promise(() => {}); });
setInterval(() => { if (!leader) { run = load(KEY); if (ready) rRun(); } }, 10000);
const old = load(OLD); if (old && leader) { archive.unshift({ id: old.id, start: old.start, end: old.lastT, capital: old.capital, eq: old.curve.at(-1)[1], profile: old.profile, maxDD: old.maxDD, n: old.trades.length }); localStorage.setItem(ARC, JSON.stringify(archive)); localStorage.removeItem(OLD); away = 'Uygulama yenilendi. Önceki sürümdeki denemeniz Denemeler sekmesine kaydedildi.'; }
rRuns(); rStatus(); stream(syms(), second); news().then(rNews);
await Promise.all([init(syms()), sync()].map(p => p.catch(e => console.error(e)))); doneM = Math.floor((now() - 2) / 300); doneH = Math.floor((now() - 2) / 3600); ready = true;
const ok = !!feed.data.H.BTCUSDT; $('start').disabled = !ok; $('start').textContent = ok ? 'Simülasyonu başlat' : 'Binance verisine ulaşılamıyor';
rScan(); rRun(); banner();
