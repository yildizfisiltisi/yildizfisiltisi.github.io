import { createChart, AreaSeries } from './vendor/lightweight-charts.js';
import { COINS, RISK, HOR, Brain, newRun, equity, decide, resume } from './engine.js';
import { MODEL } from './model.js';
import { net, connect, ready, rate } from './feeds.js';

const $ = id => document.getElementById(id), brain = new Brain(MODEL);
const nf = (x, d = 2) => x.toLocaleString('tr-TR', { minimumFractionDigits: d, maximumFractionDigits: d }), sg = x => x > 0 ? '+' : x < 0 ? '−' : '';
const tl = x => nf(x) + ' TL', stl = (x, d = 2) => (Math.abs(x) < 0.5 * 10 ** -d ? '' : sg(x)) + nf(Math.abs(x), d) + ' TL', pct = (x, d = 2) => sg(x) + '%' + nf(Math.abs(x) * 100, d), cls = x => x > 1e-9 ? 'up' : x < -1e-9 ? 'down' : '';
const clock = (t, s = true) => new Date(t * 1000).toLocaleTimeString('tr-TR', { timeZone: 'Europe/Istanbul', hour: '2-digit', minute: '2-digit', ...(s && { second: '2-digit' }) });
const date = t => new Date(t * 1000).toLocaleString('tr-TR', { timeZone: 'Europe/Istanbul', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const dur = s => s < 60 ? `${s} sn` : s < 3600 ? `${Math.floor(s / 60)} dk` : `${Math.floor(s / 3600)} sa ${Math.floor(s % 3600 / 60)} dk`;
const price = x => nf(x, x >= 1000 ? 2 : x >= 10 ? 2 : 4) + ' $';

const KEY = 'borsa-pilotu-3', ARC = 'borsa-pilotu-3-arsiv';
const load = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
let run = load(KEY), arc = load(ARC) ?? [], look = null, sec = [], range = 'sec', leader = false, away = '', lastSave = 0, last = 0, up = false;
const fx = () => net.fx?.b ?? run?.fx ?? 0;
const save = () => { if (!leader || !run) return; lastSave = Date.now(); try { localStorage.setItem(KEY, JSON.stringify(run)); } catch { away = 'Tarayıcı kaydı reddetti; sayfa kapanırsa bu deneme kaybolur.'; } };

// ---- grafik ----
let ch, area; const T = t => t + 10800;
function chart(all) {
  if (!run) return;
  if (!ch) { ch = createChart($('chart'), { autoSize: true, handleScroll: { vertTouchDrag: false }, localization: { locale: 'tr-TR' }, timeScale: { timeVisible: true, secondsVisible: true, minBarSpacing: 0.01, borderVisible: false }, rightPriceScale: { borderVisible: false }, layout: { background: { color: 'transparent' }, textColor: '#9ba6b2', fontFamily: 'IBM Plex Sans, system-ui, sans-serif', attributionLogo: false }, grid: { vertLines: { visible: false }, horzLines: { color: '#2a313a' } } }); area = ch.addSeries(AreaSeries, { lineWidth: 2, lineColor: '#338ced', topColor: 'rgba(51, 140, 237, 0.2)', bottomColor: 'rgba(51, 140, 237, 0)', priceFormat: { type: 'custom', minMove: 0.01, formatter: x => nf(x) } }); all = true; }
  if (range === 'all') { if (all || run.active % 10 === 0) { const f = fx(), o = []; for (const [t, v] of run.curve) if (!o.length || T(t) > o.at(-1).time) o.push({ time: T(t), value: v * f }); area.setData(o); ch.timeScale().fitContent(); } return; }
  if (all) area.setData(sec.map(([t, v]) => ({ time: T(t), value: v }))); else if (sec.length) area.update({ time: T(sec.at(-1)[0]), value: sec.at(-1)[1] });
  if (all || sec.length < 300) ch.timeScale().fitContent(); 
}

// ---- çizim ----
const dl = a => a.map(([k, v, c]) => `<div><dt>${k}</dt><dd class="${c ?? ''}">${v}</dd></div>`).join('');
function paint(tape) {
  const n = $('net'); n.className = 'net' + (Date.now() - net.at < 3000 ? ' ok' : ''); n.textContent = `Binance: ${net.state}` + (net.rate ? `, saniyede ${net.rate} veri` : '');
  $('banner').hidden = !away; $('banner').textContent = away; coins(); if (!run || !net.book.every(Boolean)) return;
  const f = fx(), e = equity(run, net.book), d = e * f - run.tl, g = e / run.cap - 1;
  $('eq').textContent = tl(e * f); $('pl').textContent = `${stl(d)} (${pct(d / run.tl, 3)})`; $('pl').className = 'pl ' + cls(d);
  $('stats').innerHTML = dl([['Al-sat sonucu', `${stl((e - run.cap) * f)} (${pct(g, 3)})`, cls(g)], ['Dolar/TL etkisi', stl(d - (e - run.cap) * run.fx)], ['İşlem', run.orders.toLocaleString('tr-TR')], ['Son 1 dakikada', run.mins.length + ' işlem'], ['Kârlı satış', run.closed ? `%${Math.round(run.wins / run.closed * 100)}` : '–'], ['Satış başına', run.closed ? stl((e - run.cap) / run.closed * f, 3) : '–'], ['En iyi / en kötü', `${stl(run.best * f, 3)} / ${stl(run.worst * f, 3)}`], ['En büyük düşüş', '%' + nf(run.dd * 100, 3)], ['Çalışma süresi', dur(run.active)]]);
  $('paceNow').textContent = run.halted ? 'Kayıp sigortası attı, işlem durdu.' : `Elde: ${Object.keys(run.pos).join(', ') || 'yalnız nakit'}. En geç ${run.pace} saniyede bir işlem.`;
  $('fees').innerHTML = [[0, 'Komisyonsuz borsa (%0)'], [0.00075, 'Binance, BNB ile (%0,075)'], [0.001, 'Binance, normal (%0,1)']].map(([r, k]) => { const v = Math.max(0, (e + run.feePaid - run.turnover * r) * f); return `<tr><td>${k}${r === run.fee ? '<small>bu deneme</small>' : ''}</td><td class="n">${tl(v)}<small class="${cls(v - run.tl)}">${pct(v / run.tl - 1)}</small></td></tr>`; }).join('') + `<tr><td>Ödenen alış-satış farkı</td><td class="n">${tl(run.spreadPaid * f)}</td></tr>`;
  if (tape) $('tape').innerHTML = [...run.tape].reverse().slice(0, 80).map(x => `<li><time>${clock(x.t)}</time><span><b>${x.c}</b> ${x.side > 0 ? 'alındı' : 'satıldı'}</span><b class="${cls(x.pnl ?? 0)}">${x.pnl != null ? stl(x.pnl * f, 3) : tl(x.usd * f)}</b><small>${price(x.px)}, ${x.forced ? 'tempo için en iyi seçenek' : x.why}${x.sec != null ? `, ${x.sec} sn tutuldu` : ''}</small></li>`).join('');
}
$('coins').innerHTML = COINS.map(c => `<div class="coin" id="c-${c.c}"><div class="top"><span><b>${c.c}</b> <span class="soft">${c.name}</span></span><b data-k="p">–</b></div><svg viewBox="0 0 120 40" preserveAspectRatio="none" aria-hidden="true"><path/></svg><div class="bar"><i></i></div><div class="top soft"><span data-k="e">öngörü hazırlanıyor</span><span data-k="s"></span></div></div>`).join('');
function coins() {
  COINS.forEach((c, i) => {
    const el = $('c-' + c.c), k = x => el.querySelector(`[data-k=${x}]`), b = net.book[i]; if (!b) return; k('p').textContent = price((b[0] + b[1]) / 2);
    const y = brain.tape[i].c.slice(-120); if (y.length > 2) { const lo = Math.min(...y), h = Math.max(...y) - lo || 1; el.querySelector('path').setAttribute('d', 'M' + y.map((v, j) => `${j * 120 / (y.length - 1)} ${38 - (v - lo) / h * 36}`).join('L')); }
    if (look) { const p = look[i].bp, w = Math.min(50, Math.abs(p) * 16), n = el.querySelector('i'); n.style.cssText = `background:var(--${p > 0 ? 'up' : 'down'});width:${w}%;left:${p > 0 ? 50 : 50 - w}%`; k('e').textContent = `beklenen ${sg(p)}${nf(Math.abs(p), 2)}`; }
    k('s').textContent = run?.pos[c.c] ? 'elde' : `alış-satış farkı ${nf((b[1] / b[0] - 1) * 1e4, 2)}`;
  });
  const k = brain.card; $('card').innerHTML = dl([['Yön isabeti', k.n > 50 ? `%${nf(k.hit / k.n * 100, 1)}` : 'ölçülüyor'], ['Ölçülen öngörü', k.n.toLocaleString('tr-TR')], ['Yazı tura olsaydı', '%50']]);
}

// ---- saniyelik karar: kapanıştan 0,25 sn sonra öngörü, 0,2 sn sonra (ağ gecikmesi payı) emir ----
let todo = 0;
function beat() {
  if (!up) return; const ms = Date.now(), t = Math.floor((ms - 250) / 1000);
  if (t !== last) {
    last = t; todo = 0;
    if (ready()) { look = brain.look(t, net.book); todo = ms + 200; const b = $('start'); if (b.disabled) { b.disabled = false; b.textContent = 'Simülasyonu başlat'; } }
    if (!document.hidden) paint(false);
  }
  if (!todo || ms < todo) return; todo = 0;
  if (!run || !leader || t <= run.lastT || !ready()) return;
  if (t - run.lastT > 30) { const g = t - run.lastT; resume(run, net.book, t); away = `Sayfa ${dur(g)} kapalı kaldı. Bu sürede işlem yapılmadı; eldekiler dönüşteki fiyattan satıldı ve devam edildi.`; sec = []; save(); }
  const n = run.orders, e = decide(run, look, net.book, t); sec.push([t, e * fx()]); const cut = sec.length > 900; if (cut) sec = sec.slice(-600);
  if (!document.hidden) { paint(run.orders !== n); chart(cut); } if (Date.now() - lastSave > 5000) save();
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) { paint(true); chart(true); } });
addEventListener('pagehide', save);

// ---- düğmeler ----
const val = n => document.querySelector(`[name=${n}]:checked`).value;
const note = () => { const r = RISK[val('risk')], f = +val('fee'); $('note').textContent = `Her alışta hesabın %${r.share * 100}'${{ 10: 'u', 20: 'si', 33: 'ü' }[r.share * 100]} kullanılır, zirveden %${r.dd * 100} kayıpta sistem durur. ${f ? 'Bu komisyonla ve bu hızda hesap saatler içinde erir; karşılaştırmak için seçebilirsiniz.' : 'Komisyonsuz spot işlemi MEXC gibi bazı borsalar ilan ediyor. Fiyatlar Binance\'ten alınır.'}`; };
$('setup').addEventListener('change', note); note();
$('setup').addEventListener('submit', e => {
  e.preventDefault(); if (!ready()) return; if (!leader) { away = 'Uygulama başka bir sekmede açık. Oradan devam edin.'; return paint(); }
  const t = Math.floor((Date.now() - 250) / 1000); away = ''; sec = []; run = newRun({ tl: +$('tl').value, fx: net.fx.b, ask: net.fx.a, risk: val('risk'), pace: +val('pace'), fee: +val('fee'), t: t - 1 }); show(); save(); scrollTo({ top: 0 });
});
$('stop').addEventListener('click', () => {
  if (!run || !leader || !confirm('Deneme bitirilsin mi? Sonuç aşağıdaki listeye kaydedilir.')) return; const e = equity(run, net.book) * fx();
  arc.unshift({ start: run.start, active: run.active, tl: run.tl, eq: e, n: run.orders, risk: run.risk, fee: run.fee, dd: run.dd }); localStorage.setItem(ARC, JSON.stringify(arc.slice(0, 100))); localStorage.removeItem(KEY); run = null; away = ''; ch?.remove(); ch = area = null; show(); runs();
});
$('dash').addEventListener('change', e => { if (e.target.name === 'range') { range = e.target.value; chart(true); } });
function show() { $('setup').hidden = !!run; $('dash').hidden = $('two').hidden = !run; paint(true); chart(true); }
function runs() { $('runs').innerHTML = arc.length ? `<table><thead><tr><th>Başlangıç</th><th>Ayar</th><th class="n">Sonuç</th></tr></thead><tbody>${arc.map(a => `<tr><td>${date(a.start)}<small>${dur(a.active)}, ${a.n.toLocaleString('tr-TR')} işlem</small></td><td>${RISK[a.risk].name} risk<small>komisyon %${nf(a.fee * 100, 3)}</small></td><td class="n">${tl(a.eq)}<small class="${cls(a.eq - a.tl)}">${pct(a.eq / a.tl - 1, 3)}</small></td></tr>`).join('')}</tbody></table>` : '<p class="soft">Henüz biten deneme yok.</p>'; }
$('facts').innerHTML = MODEL.facts;

// ---- başlat: tek sekme işlem yapar ----
leader = await new Promise(r => { if (!navigator.locks) return r(true); navigator.locks.request('borsa-pilotu', { ifAvailable: true }, l => { r(!!l); return l ? new Promise(() => {}) : undefined; }); });
if (!leader) { away = 'Uygulama başka bir sekmede açık. Bu sekme işlem yapmaz.'; run = null; navigator.locks.request('borsa-pilotu', () => location.reload()); }
runs(); show(); up = true; rate().catch(() => {}); connect(brain, beat); setInterval(beat, 100);
