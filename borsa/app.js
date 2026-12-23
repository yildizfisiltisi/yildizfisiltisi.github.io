import { createChart, LineSeries, AreaSeries, CandlestickSeries, createSeriesMarkers } from './vendor/lightweight-charts.js';
import * as E from './engine.js';
import { BYSYM, MARKET_NAME } from './universe.js';
import { feed, refresh, stream, deepCrypto, pollCrypto } from './feeds.js';

const $ = id => document.getElementById(id), now = () => Math.floor(Date.now() / 1000);
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const nf = (x, d = 2) => x.toLocaleString('tr-TR', { minimumFractionDigits: d, maximumFractionDigits: d });
const tl = x => nf(x) + ' TL', sg = x => x > 0 ? '+' : x < 0 ? '−' : '';
const stl = x => sg(x) + nf(Math.abs(x)) + ' TL', pct = x => sg(x) + '%' + nf(Math.abs(x) * 100);
const cls = x => x > 0.004 ? 'up' : x < -0.004 ? 'down' : '';
const price = (x, m) => nf(x, m !== 'CRYPTO' || x >= 100 ? 2 : x >= 1 ? 3 : 5) + (m === 'US' ? ' $' : ' TL');
const TZ = { timeZone: 'Europe/Istanbul' };
const hm = t => new Date(t * 1000).toLocaleTimeString('tr-TR', { ...TZ, hour: '2-digit', minute: '2-digit' });
const dhm = t => E.dayTR(t) === E.dayTR(now()) ? hm(t) : new Date(t * 1000).toLocaleString('tr-TR', { ...TZ, day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const code = s => BYSYM[s]?.code ?? s, css = v => { const e = document.createElement('i'); e.style.color = `var(${v})`; document.body.append(e); const c = getComputedStyle(e).color; e.remove(); return c; };
const score = x => sg(x) + Math.abs(Math.round(x * 100));

// ---- kayıt ----
const KEY = 'borsa-pilotu-1', ARC = 'borsa-pilotu-arsiv';
const load = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
let run = load(KEY), archive = load(ARC) ?? [], table = [], ready = false, leader = false, nextAt = 0, busy = false, away = '';
const save = () => {
  if (!leader || !run) return;
  if (run.curve.length > 3000) run.curve = run.curve.filter((_, i, a) => i % 2 === 0 || i > a.length - 200);
  try { localStorage.setItem(KEY, JSON.stringify(run)); } catch { away = 'Tarayıcı kaydı reddetti; sayfa kapanırsa ilerleme kaybolabilir.'; }
};
const ctx = () => ({ live: true, news: feed.live?.news, fund: feed.fund });

// ---- grafikler ----
const charts = [];
function mk(el, opts = {}) {
  const c = createChart(el, { autoSize: true, handleScroll: { vertTouchDrag: false }, timeScale: { timeVisible: true, secondsVisible: false, minBarSpacing: 0.01 }, localization: { locale: 'tr-TR' }, ...opts });
  const paint = () => c.applyOptions({ layout: { background: { color: 'transparent' }, textColor: css('--soft'), fontFamily: 'IBM Plex Sans, system-ui, sans-serif', attributionLogo: false }, grid: { vertLines: { visible: false }, horzLines: { color: css('--line') } }, rightPriceScale: { borderVisible: false } });
  paint(); charts.push(paint); return c;
}
const T = t => t + 10800; // grafik ekseni Türkiye saatiyle
const uniq = a => { const o = []; for (const [t, v] of a) { const x = { time: T(t), value: v }; if (o.length && o.at(-1).time >= x.time) o[o.length - 1] = { time: o.at(-1).time, value: v }; else o.push(x); } return o; };
let eqC, eqS;
function drawEq() {
  if (!eqC) { eqC = mk($('eqChart')); eqS = eqC.addSeries(AreaSeries, { lineWidth: 2, priceFormat: { type: 'custom', minMove: 0.01, formatter: x => nf(x) } }); eqS.applyOptions({ lineColor: css('--s1'), topColor: css('--s1').replace('rgb(', 'rgba(').replace(')', ', 0.18)'), bottomColor: 'transparent' }); eqS.base = eqS.createPriceLine({ price: run.capital, color: css('--soft'), lineStyle: 2, lineWidth: 1, title: 'Başlangıç' }); }
  eqS.base.applyOptions({ price: run.capital }); eqS.setData(uniq(run.curve)); eqC.timeScale().fitContent();
}
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { charts.forEach(f => f()); eqS?.applyOptions({ lineColor: css('--s1') }); });

// ---- çizim ----
function rStatus() {
  const s = feed.status, o = (n, v, good, extra = '') => `<span class="${v === good ? 'ok' : v === 'bekliyor' ? '' : 'warn'}">${n}: ${esc(v)}${extra}</span>`;
  $('status').innerHTML = o('Kripto', s.crypto, 'canlı') + o('Hisse', s.stock, 'gecikmeli', s.stock === 'gecikmeli' ? ' (15 dk)' : '') + o('Haber', s.news, 'güncel', s.newsT ? ', ' + dhm(s.newsT) : '');
}
function rEq() {
  if (!run) return;
  const e = E.equity(run, feed.data, now(), true), d = e - run.capital;
  $('eq').textContent = tl(e);
  $('pl').className = 'pl ' + cls(d); $('pl').textContent = `${stl(d)} (${pct(d / run.capital)}) ${Math.abs(d) < 0.005 ? '' : d > 0 ? 'kâr' : 'zarar'}`;
  const st = E.stats(run), inv = e - run.cash;
  $('stats').innerHTML = [['Başlangıç', tl(run.capital)], ['Nakit', tl(run.cash)], ['Yatırımda', tl(inv)], ['Satışlardan kâr/zarar', stl(st.realized)], ['Ödenen komisyon', tl(run.feesPaid)], ['En büyük düşüş', '%' + nf(run.maxDD * 100)], ['Kapanan işlem', st.n + (st.n ? `, %${Math.round(st.win * 100)} kârlı` : '')], ['Tarama', run.scans.toLocaleString('tr-TR')]].map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('');
  const q = Object.values(run.pos);
  $('positions').innerHTML = q.length ? `<table><thead><tr><th>Varlık</th><th class="n opt">Alış</th><th class="n">Şimdi</th><th class="n opt">Zarar-kes</th><th class="n">Kâr/zarar</th></tr></thead><tbody>${q.map(p => {
    const x = feed.data.sym[p.s]?.live?.p ?? p.last, v = x * p.qty * (p.m === 'US' ? E.fxAt(feed.data, now()) ?? p.fx : 1), g = v - p.paid;
    return `<tr><td><button class="lnk" data-s="${p.s}">${code(p.s)}</button><small>${tl(p.paid)}, ${dhm(p.t)}</small></td><td class="n opt">${price(p.entry, p.m)}</td><td class="n">${price(x, p.m)}</td><td class="n opt">${price(p.stop, p.m)}</td><td class="n ${cls(g)}">${stl(g)}<small>${pct(g / p.paid)}</small></td></tr>`;
  }).join('')}</tbody></table>` : '<p class="empty">Şu an elde varlık yok. Sistem uygun fırsat bekliyor.</p>';
}
function rRun() {
  $('setup').hidden = !!run; $('dash').hidden = !run; if (!run) return;
  rEq(); drawEq();
  $('log').innerHTML = [...run.log].reverse().slice(0, 120).map(l => `<li><time>${dhm(l.t)}</time><span>${esc(l.msg)}${l.pnl != null ? ` <b class="${cls(l.pnl)}">${stl(l.pnl)}</b>` : l.tl ? ` <b>${tl(l.tl)}</b>` : ''}</span></li>`).join('');
  $('trades').innerHTML = tradesTable(run.trades);
}
const tradesTable = t => t.length ? `<table><thead><tr><th>Varlık</th><th class="opt">Alış</th><th>Satış</th><th class="opt">Neden</th><th class="n">Kâr/zarar</th></tr></thead><tbody>${[...t].reverse().slice(0, 100).map(x => `<tr><td><b>${code(x.s)}</b><small>${tl(x.paid)}</small></td><td class="opt">${price(x.in, x.m)}<small>${dhm(x.t0)}</small></td><td>${price(x.out, x.m)}<small>${dhm(x.t1)}</small></td><td class="opt">${esc(x.why1)}</td><td class="n ${cls(x.pnl)}">${stl(x.pnl)}<small>${pct(x.pnl / x.paid)}</small></td></tr>`).join('')}</tbody></table>` : '<p class="empty">Henüz satış yapılmadı.</p>';
function rScan() {
  $('scan').innerHTML = table.length ? `<table><thead><tr><th>Varlık</th><th class="n">Fiyat</th><th class="n">Puan</th><th class="n opt">Trend</th><th class="n opt">İvme</th><th class="n opt">Son 5 dk</th><th class="n opt">Haber</th><th>Karar</th></tr></thead><tbody>${table.map(w => { const u = BYSYM[w.s], z = x => x == null ? '–' : score(x); return `<tr data-s="${w.s}"><td><button class="lnk" data-s="${w.s}">${u.code}</button><small>${esc(u.name)}</small></td><td class="n">${price(w.price, u.m)}</td><td class="n"><b>${score(w.score)}</b></td><td class="n opt">${z(w.trend)}</td><td class="n opt">${z(w.mom)}</td><td class="n opt ${w.flash > 0 ? 'up' : w.flash < 0 ? 'down' : ''}">${w.flash == null ? '–' : pct(w.flash)}</td><td class="n opt">${z(w.news)}</td><td>${esc(w.why)}</td></tr>`; }).join('')}</tbody></table>` : '<p class="empty">Veri bekleniyor.</p>';
  const n = feed.live?.news ?? [];
  $('news').innerHTML = n.length ? n.slice(0, 80).map(x => `<li><a href="${esc(/^https:/.test(x.url) ? x.url : '#')}" target="_blank" rel="noopener noreferrer">${esc(x.title)}</a><small>${x.s > 0 ? '<span class="up">▲ olumlu</span>, ' : x.s < 0 ? '<span class="down">▼ olumsuz</span>, ' : ''}${esc(x.src)}, ${dhm(x.t)}${x.syms.length ? ', ' + x.syms.map(code).join(' ') : ''}</small></li>`).join('') : '<li class="empty">Haber verisi henüz gelmedi.</li>';
}
function banner() {
  const m = [];
  if (ready && feed.status.crypto !== 'canlı') m.push('Canlı kripto fiyatlarına bu ağdan ulaşılamıyor.');
  if (ready && feed.status.stock !== 'gecikmeli') m.push('Hisse fiyatlarına şu an ulaşılamıyor.');
  if (ready && !feed.live) m.push('Haber verisi henüz yok; kararlar haber puanı olmadan veriliyor.');
  if (ready && run && !leader) m.push('Simülasyon başka bir sekmede açık. Bu sekme yalnız izler.');
  if (run?.halted) m.push('Toplam kayıp sigortası attı. Sistem yeni alım yapmıyor; bitirip yeni bir deneme başlatabilirsiniz.');
  if (away) m.push(away);
  $('banner').hidden = !m.length; $('banner').textContent = m.join(' ');
}
function preview() { // simülasyon başlamadan da puan tablosu dolsun
  const r = E.newRun({ capital: 1e6, profile: 'low', markets: ['BIST', 'US', 'CRYPTO'], t: now() - 1 }); table = E.step(r, feed.data, now(), ctx()).map(x => ({ ...x, why: x.why === 'alındı' || x.why === 'pozisyon sınırı dolu' ? 'alıma uygun' : x.why }));
}

// ---- karar: eldeki en taze fiyatlarla ----
function decide() {
  if (!Object.keys(feed.data.sym).length) return;
  const r = E.step(run, feed.data, now(), ctx()); if (!r.length) return;
  table = r; const top = r.find(x => x.why !== 'elde'), last = run.log.at(-1);
  const e = { t: now(), k: 'scan', msg: `${r.length} varlık tarandı.` + (top ? ` En yüksek puan ${code(top.s)} ${score(top.score)}: ${top.why}.` : '') };
  if (last?.k === 'scan') run.log[run.log.length - 1] = e; else run.log.push(e);
}
const can = () => run && leader && ready && !busy && !run.ended && now() - run.lastT < 2 * E.BAR;
// Kripto için hızlı döngü: 10 saniyede bir yeniden karar
setInterval(async () => { if (!can()) return; try { await pollCrypto(); if (can()) { decide(); save(); rRun(); rScan(); } } catch { /* dakikalık tarama yeniden dener */ } }, 10000);

// ---- dakikalık döngü ----
async function scan(first) {
  if (busy) return; busy = true;
  try {
    await refresh(first);
    if (!leader && run) run = load(KEY);
    if (run && leader) {
      const t = now(), gap = t - run.lastT;
      if (gap > 2 * E.BAR) { // sayfa kapalıyken geçen süreyi gerçek mumlarla tamamla
        const oldest = Math.min(...Object.values(feed.data.sym).filter(p => p.meta.m === 'CRYPTO').map(p => p.t[0]));
        if (run.lastT - 90 * E.BAR < oldest) await deepCrypto(run.lastT - 90 * E.BAR).catch(() => {});
        const a = run.trades.length, n0 = run.log.filter(l => l.k === 'buy').length;
        E.replay(run, feed.data, t - E.BAR, { news: feed.live?.news, fund: feed.fund });
        away = `Siz yokken geçen ${gap > 5400 ? Math.round(gap / 3600) + ' saat' : Math.round(gap / 60) + ' dakika'} gerçek fiyatlarla tamamlandı: ${run.log.filter(l => l.k === 'buy').length - n0} alış, ${run.trades.length - a} satış.`;
      }
      decide();
      save();
    } else preview();
    ready = true; $('start').disabled = !Object.keys(feed.data.sym).length; $('start').textContent = $('start').disabled ? 'Fiyat verisine ulaşılamıyor' : 'Simülasyonu başlat';
  } catch (e) { console.error(e); away = 'Tarama sırasında hata oluştu, bir dakika sonra yeniden denenecek: ' + e.message; }
  finally { busy = false; nextAt = Date.now() + 60000; rStatus(); rRun(); rScan(); banner(); }
}
setInterval(() => { if (Date.now() >= nextAt && nextAt) { nextAt = 0; scan(); } $('next').textContent = nextAt ? `Hisse ve haber ${Math.max(0, Math.ceil((nextAt - Date.now()) / 1000))} sn sonra yenilenecek` : 'Taranıyor…'; }, 1000);
document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() > nextAt) scan(); });

// ---- kurulum ----
const form = () => {
  const fees = structuredClone(E.FEES); fees.BIST.pct = +$('fBIST').value / 100; fees.US.fixUsd = +$('fUS').value; fees.US.pct = +$('fFX').value / 100; fees.CRYPTO.pct = +$('fCRYPTO').value / 100;
  return { capital: +$('capital').value, profile: document.querySelector('[name=profile]:checked').value, often: document.querySelector('[name=often]:checked').value === '1', markets: [...document.querySelectorAll('[name=market]:checked')].map(x => x.value), fees };
};
const note = () => { const f = form(), p = E.PROFILES[f.profile]; $('riskNote').textContent = `Bir işlemde hedeflenen en fazla kayıp %${nf(p.risk * 100, 1)}. Gün içinde %${nf(p.dayLoss * 100, 1)} kayıpta alım durur, zirveden %${nf(p.maxDD * 100, 0)} kayıpta her şey satılır. ${f.often ? 'Sık mod daha çok işlem yapar; kripto testinde kazancı belirgin biçimde düşürdü.' : 'Seçici mod yalnız güçlü sinyalde alır; günlerce hiç işlem yapmayabilir.'}`; };
$('setup').addEventListener('change', note); note();
$('setup').addEventListener('submit', async e => {
  e.preventDefault(); const f = form(); if (!f.markets.length) { away = 'En az bir piyasa seçin.'; return banner(); }
  if (!leader) { away = 'Başka bir sekme açık. Simülasyonu oradan başlatın.'; return banner(); }
  away = ''; run = E.newRun({ ...f, t: now() - 1 });
  run.log.push({ t: now(), k: 'info', msg: `Simülasyon ${tl(f.capital)} ile başladı (${E.PROFILES[f.profile].name.toLocaleLowerCase('tr')}, ${f.often ? 'sık' : 'seçici'}).` });
  rRun(); scrollTo({ top: 0 }); await scan();
});
$('stop').addEventListener('click', () => {
  if (!leader || !run || !confirm('Simülasyon bitirilsin mi? Açık pozisyonlar şu anki fiyattan değerlenir ve sonuç Denemeler sekmesine kaydedilir.')) return;
  const eq = E.equity(run, feed.data, now(), true), s = E.stats(run);
  archive.unshift({ id: run.id, start: run.start, end: now(), capital: run.capital, eq, profile: run.profile, often: run.often, markets: run.markets, n: s.n, win: s.win, maxDD: run.maxDD, fees: run.feesPaid });
  localStorage.setItem(ARC, JSON.stringify(archive.slice(0, 100))); localStorage.removeItem(KEY); run = null; away = ''; eqC?.remove(); eqC = eqS = null; $('eqChart').textContent = ''; preview(); rRun(); rScan(); rRuns(); banner();
});
function rRuns() { $('runs').innerHTML = archive.length ? `<table><thead><tr><th>Dönem</th><th class="opt">Ayar</th><th class="n">Sonuç</th><th class="n opt">En büyük düşüş</th><th class="n">İşlem</th></tr></thead><tbody>${archive.map(a => `<tr><td>${dhm(a.start)}<small>${dhm(a.end)} bitti</small></td><td class="opt">${E.PROFILES[a.profile].name}, ${a.often ? 'sık' : 'seçici'}<small>${a.markets.map(m => MARKET_NAME[m]).join(', ')}</small></td><td class="n">${tl(a.eq)}<small class="${cls(a.eq - a.capital)}">${pct(a.eq / a.capital - 1)}</small></td><td class="n opt">%${nf(a.maxDD * 100)}</td><td class="n">${a.n}</td></tr>`).join('')}</tbody></table>` : '<p class="empty">Henüz biten deneme yok.</p>'; }
rRuns();
document.querySelector('.tabs').addEventListener('click', e => { const b = e.target.closest('[data-tab]'); if (!b) return; for (const x of document.querySelectorAll('[data-tab]')) { const on = x === b; x.setAttribute('aria-selected', on); $('tab-' + x.dataset.tab).hidden = !on; } });

// ---- geçmiş test ----
let btC;
$('btRun').addEventListener('click', async () => {
  const b = $('btRun'), f = form(), end = Math.floor(now() / E.BAR) * E.BAR, from = end - $('btDays').value * 86400; b.disabled = true;
  try {
    if (!f.markets.length) throw new Error('en az bir piyasa seçin');
    $('btMsg').textContent = 'Geçmiş fiyatlar alınıyor…'; if (f.markets.includes('CRYPTO')) await deepCrypto(from - 90 * E.BAR);
    const use = f.markets.filter(m => Object.values(feed.data.sym).some(p => p.meta.m === m && p.t[90] < end - 86400 && p.dc.length > 50)), miss = f.markets.filter(m => !use.includes(m)).map(m => MARKET_NAME[m]);
    if (!use.length) throw new Error('seçili piyasalar için geçmiş veri yok');
    const res = [];
    for (const k of ['low', 'mid', 'high']) { $('btMsg').textContent = `${E.PROFILES[k].name} hesaplanıyor…`; await new Promise(r => setTimeout(r, 20)); const r = E.newRun({ ...f, markets: use, profile: k, t: from }); E.replay(r, feed.data, end); res.push(r); }
    btC?.remove(); $('btChart').hidden = false; btC = mk($('btChart'));
    ['--s1', '--s2', '--s3'].forEach((v, i) => btC.addSeries(LineSeries, { color: css(v), lineWidth: 2, priceLineVisible: false, priceFormat: { type: 'custom', minMove: 0.01, formatter: x => nf(x) } }).setData(uniq(res[i].curve))); btC.timeScale().fitContent();
    $('btLegend').innerHTML = res.map((r, i) => `<span><i style="background:var(--s${i + 1})"></i>${E.PROFILES[r.profile].name}</span>`).join('');
    const hold = E.holdReturn(feed.data, use, from, end);
    $('btOut').innerHTML = `<table><thead><tr><th>Risk</th><th class="n">Sonuç</th><th class="n">En büyük düşüş</th><th class="n">İşlem</th><th class="n opt">Kârlı oran</th><th class="n opt">Komisyon</th></tr></thead><tbody>${res.map(r => { const e = r.curve.at(-1)[1], s = E.stats(r); return `<tr><td>${E.PROFILES[r.profile].name}</td><td class="n">${tl(e)}<small class="${cls(e - r.capital)}">${pct(e / r.capital - 1)}</small></td><td class="n">%${nf(r.maxDD * 100)}</td><td class="n">${s.n}</td><td class="n opt">${s.win == null ? '–' : '%' + Math.round(s.win * 100)}</td><td class="n opt">${tl(r.feesPaid)}</td></tr>`; }).join('')}</tbody></table>`;
    $('btMsg').textContent = hold == null ? '' : `Karşılaştırma: aynı varlıklar eşit tutarda alınıp hiç dokunulmasaydı sonuç ${pct(hold)} olurdu (masrafsız).` + (miss.length ? ` Geçmiş verisi olmadığı için teste girmeyen: ${miss.join(', ')}.` : '');
  } catch (e) { $('btMsg').textContent = 'Test tamamlanamadı: ' + e.message; } finally { b.disabled = false; }
});

// ---- varlık ayrıntısı ----
let dC;
function detail(s) {
  const p = feed.data.sym[s], u = BYSYM[s], w = table.find(x => x.s === s); if (!p) return;
  $('dTitle').textContent = `${u.code}, ${u.name}`; $('detail').showModal(); dC?.remove(); dC = mk($('dChart'));
  const S = dC.addSeries(CandlestickSeries, { upColor: css('--up'), downColor: css('--down'), wickUpColor: css('--up'), wickDownColor: css('--down'), borderVisible: false, priceFormat: { type: 'custom', minMove: 0.00001, formatter: x => nf(x, x >= 100 ? 2 : 4) } });
  const bars = p.bars.slice(-400); S.setData(bars.map(b => ({ time: T(b[0]), open: b[1], high: b[2], low: b[3], close: b[4] })));
  const near = t => T(bars.reduce((a, b) => b[0] <= t ? b[0] : a, bars[0][0])), mk1 = (t, buy) => ({ time: near(t), position: buy ? 'belowBar' : 'aboveBar', color: css('--s1'), shape: buy ? 'arrowUp' : 'arrowDown', text: buy ? 'Alış' : 'Satış' });
  if (run) { const m = run.trades.filter(x => x.s === s).flatMap(x => [mk1(x.t0, 1), mk1(x.t1, 0)]); if (run.pos[s]) m.push(mk1(run.pos[s].t, 1)); createSeriesMarkers(S, m.filter(x => x.time > T(bars[0][0])).sort((a, b) => a.time - b.time)); }
  dC.timeScale().setVisibleLogicalRange({ from: bars.length - 130, to: bars.length + 3 });
  const f = feed.fund[s], z = x => x == null ? 'veri yok' : score(x);
  $('dBody').innerHTML = (w ? `<dl class="stats">${[['Toplam puan', score(w.score)], ['Alım eşiği', score(w.need)], ['Günlük trend', z(w.trend)], ['Kısa vadeli ivme', z(w.mom)], ['Zamanlama', z(w.timing)], ['Haber', z(w.news)], ['Şirket', z(w.fund)], ['RSI', Math.round(w.rsi)], ['Son 5 dakika', w.flash == null ? 'veri yok' : pct(w.flash)]].map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl><p style="margin-top:12px">Karar: <b>${esc(w.why)}</b></p>` : '') + (f ? `<p class="soft">${[['F/K', f.pe], ['Özsermaye kârlılığı %', f.roe], ['Borç/özsermaye', f.de], ['Yıllık gelir artışı %', f.rg]].filter(x => x[1] != null).map(([a, b]) => `${a}: ${nf(b, 1)}`).join(', ')}</p>` : '');
}
document.querySelector('main').addEventListener('click', e => { const x = e.target.closest('[data-s]'); if (x) detail(x.dataset.s); });
$('dClose').addEventListener('click', () => $('detail').close());

// ---- başlat: tek sekme yönetir ----
const lead = () => { leader = true; if (run) run = load(KEY) ?? run; if (ready) scan(); };
const got = await new Promise(r => { if (!navigator.locks) return r(true); navigator.locks.request('borsa-pilotu', { ifAvailable: true }, l => { r(!!l); return l ? new Promise(() => {}) : undefined; }); });
if (got) leader = true; else navigator.locks.request('borsa-pilotu', () => { lead(); return new Promise(() => {}); });
rRun(); rStatus(); scan(true);
let lastPaint = 0; stream((s, p) => { if (can() && run.pos[s] && p <= run.pos[s].stop) { decide(); save(); rRun(); rScan(); } if (run && Date.now() - lastPaint > 1000) { lastPaint = Date.now(); rEq(); } });
