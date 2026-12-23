// Karar motoru. Aynı kod hem canlı simülasyonda, hem kapalıyken kaçan süreyi tamamlarken,
// hem de geçmiş testte çalışır. Ağ erişimi yoktur; yalnız kendisine verilen veriyi kullanır.
export const BAR = 900; // 15 dk mum (saniye)

export const PROFILES = {
  low:  { name: 'Düşük risk',  risk: 0.004, cap: 0.20, maxPos: 5, entry: 0.64, dayLoss: 0.015, maxDD: 0.06 },
  mid:  { name: 'Dengeli',     risk: 0.008, cap: 0.25, maxPos: 5, entry: 0.60, dayLoss: 0.025, maxDD: 0.10 },
  high: { name: 'Yüksek risk', risk: 0.016, cap: 0.34, maxPos: 4, entry: 0.54, dayLoss: 0.05,  maxDD: 0.20 },
};
// Midas'ın Aralık 2026'da yayımladığı ücretler: BIST komisyonsuz, ABD emir başı 1,5 $, kripto %0,15 (ilk kademe).
// ABD pct: TL-dolar çevirme farkı için VARSAYIM (Midas oranı yayımlamıyor).
// Oran: işlem tutarının yüzdesi. fixUsd: emir başı sabit ücret. slip: alış-satış farkı + kayma varsayımı.
export const FEES = {
  BIST:   { pct: 0,      fixUsd: 0,   slip: 0.0010 },
  US:     { pct: 0.002,  fixUsd: 1.5, slip: 0.0003 },
  CRYPTO: { pct: 0.0015, fixUsd: 0,   slip: 0.0008 },
};
export const RULES = { stopAtr: 10, trailAtr: 20, exitScore: -0.08, coolWin: 4 * 3600, coolLoss: 12 * 3600, maxHold: 10 * 86400, minTL: 200, costGate: 3 };

const clamp = (x, a = -1, b = 1) => Math.max(a, Math.min(b, x));
function ema(a, n) { const k = 2 / (n + 1), r = new Float64Array(a.length); r[0] = a[0]; for (let i = 1; i < a.length; i++) r[i] = a[i] * k + r[i - 1] * (1 - k); return r; }
function sma(a, n) { const r = new Float64Array(a.length); let s = 0; for (let i = 0; i < a.length; i++) { s += a[i]; if (i >= n) s -= a[i - n]; r[i] = i >= n - 1 ? s / n : NaN; } return r; }
function rsi(c, n = 14) { const r = new Float64Array(c.length).fill(50); let g = 0, l = 0; for (let i = 1; i < c.length; i++) { const d = c[i] - c[i - 1]; g = (g * (n - 1) + Math.max(d, 0)) / n; l = (l * (n - 1) + Math.max(-d, 0)) / n; if (i > n) r[i] = g + l ? 100 * g / (g + l) : 50; } return r; }
// t dizisinde değeri <= x olan son dizin
function idx(t, x) { let lo = 0, hi = t.length - 1, r = -1; while (lo <= hi) { const m = (lo + hi) >> 1; if (t[m] <= x) { r = m; lo = m + 1; } else hi = m - 1; } return r; }

/** bars: [[t,o,h,l,c,v]...] (t: mum başlangıcı, sn), daily: [[t,c]...] */
export function prepare(meta, bars, daily) {
  bars = bars.filter(b => b[4] > 0 && b[2] > 0 && b[3] > 0);
  const col = i => Float64Array.from(bars, b => b[i] ?? 0);
  const p = { meta, bars, t: col(0), o: col(1), h: col(2), l: col(3), c: col(4), v: col(5) };
  const n = bars.length, tr = new Float64Array(n);
  for (let i = 0; i < n; i++) tr[i] = i ? Math.max(p.h[i] - p.l[i], Math.abs(p.h[i] - p.c[i - 1]), Math.abs(p.l[i] - p.c[i - 1])) : p.h[i] - p.l[i];
  p.atr = ema(tr, 28); p.ef = ema(p.c, 20); p.es = ema(p.c, 60); p.rsi = rsi(p.c); p.va = sma(p.v, 40);
  daily = daily.filter(d => d[1] > 0);
  p.dt = Float64Array.from(daily, d => d[0]); p.dc = Float64Array.from(daily, d => d[1]);
  p.s50 = sma(p.dc, 50); p.s200 = sma(p.dc, 200);
  const lr = p.dc.map((x, i) => i ? Math.log(x / p.dc[i - 1]) : 0);
  const m = sma(lr, 20), m2 = sma(lr.map(x => x * x), 20);
  p.dvol = m.map((x, i) => Math.sqrt(Math.max(m2[i] - x * x, 1e-8)));
  return p;
}

/** Günlük trend puanı: yalnız t anından önce KAPANMIŞ günler kullanılır. */
export function dailyTrend(p, t, live) {
  if (live && p.q?.s50 > 0) { // canlı: gün sonu göstergeleri hazır geliyor
    const q = p.q, long = q.s200 > 0 ? q.s200 : q.s50;
    return clamp((q.p > q.s50 ? 0.35 : -0.35) + (q.p > long ? 0.25 : -0.25) + clamp(Math.log(1 + (q.m1 ?? 0) / 100) / ((q.vol || 2) / 100 * Math.sqrt(21)) / 1.5) * 0.4);
  }
  const j = idx(p.dt, t - 86400);
  if (j < 50) return null;
  const c = p.dc[j], long = isNaN(p.s200[j]) ? p.s50[j] : p.s200[j];
  const m20 = Math.log(c / p.dc[j - 20]) / (p.dvol[j] * Math.sqrt(20));
  return clamp((c > p.s50[j] ? 0.35 : -0.35) + (c > long ? 0.25 : -0.25) + clamp(m20 / 1.5) * 0.4);
}

export function newsFor(news, sym, t) {
  let s = 0, k = 0;
  for (const n of news) { if (n.t > t || t - n.t > 48 * 3600 || !n.s || !n.syms.includes(sym)) continue; s += n.s * Math.exp(-(t - n.t) / (10 * 3600)); k++; }
  return k ? clamp(s / 1.5) : null;
}
export function fundScore(f) {
  if (!f) return null;
  const parts = [];
  if (f.rec != null) parts.push(clamp((2 - f.rec) / 0.7)); // analist ortalaması: 1 güçlü al, 2 tut, 3 güçlü sat
  if (f.roe != null) parts.push(clamp((f.roe - 10) / 25));
  if (f.pe != null) parts.push(f.pe <= 0 ? -0.6 : clamp((22 - f.pe) / 25, -0.6, 0.6));
  if (f.de != null) parts.push(clamp((1.2 - f.de) / 2, -0.6, 0.4));
  if (f.rg != null) parts.push(clamp(f.rg / 40));
  return parts.length ? parts.reduce((a, b) => a + b) / parts.length : null;
}

/** Bir varlığın t anındaki görünümü. ctx: {news, fund} (geçmiş testte boş) */
export function view(p, t, ctx) {
  const i = idx(p.t, t - BAR); // son kapanmış mum
  const q = ctx.live && p.q?.atr > 0 ? p.q : null; // hisselerde canlı gösterge seti
  if (i < 80 && !q) return null;
  const live = ctx.live && p.live && (i < 0 || p.live.t >= p.t[i] + BAR) ? p.live : null;
  if (i < 80 && !live) return null;
  const price = live ? live.p : p.c[i], pt = live ? live.t : p.t[i] + BAR, atr = q ? q.atr : p.atr[i];
  const trend = dailyTrend(p, t, ctx.live);
  const cross = clamp((q ? q.e20 - q.e50 : p.ef[i] - p.es[i]) / (atr * 1.5));
  const mom = i < 80 ? cross : clamp(cross * 0.6 + clamp((price - p.c[i - 26]) / (atr * 5)) * 0.4);
  const r = q ? q.rsi : p.rsi[i], surge = i >= 40 && p.va[i] > 0 ? p.v[i] / p.va[i] : 1;
  const timing = clamp((r > 74 ? -0.8 : r > 66 ? -0.2 : r >= 45 ? 0.5 : r >= 32 ? 0 : -0.3) + (surge > 1.8 ? (p.c[i] > p.o[i] ? 0.4 : -0.4) : 0));
  const flash = live && p.past5 > 0 ? price / p.past5 - 1 : null; // son ~5 dakikadaki anlık değişim
  const news = ctx.news ? newsFor(ctx.news, p.meta.s, t) : null;
  const fund = ctx.fund ? fundScore(ctx.fund[p.meta.s]) : null;
  let s = 0, w = 0;
  for (const [x, k] of [[trend, 0.35], [mom, 0.30], [timing, 0.10], [news, 0.13], [fund, 0.12]]) if (x != null) { s += x * k; w += k; }
  return { i, price, pt, atr, flash, rsi: r, trend, mom, timing, news, fund, score: s / w, fresh: t - pt <= (ctx.live ? 45 * 60 : BAR) };
}

const local = (t, tz) => { const p = {}; for (const x of fmt[tz].formatToParts(new Date(t * 1000))) p[x.type] = x.value; return p; };
const fmt = Object.fromEntries(['Europe/Istanbul', 'America/New_York'].map(z => [z, new Intl.DateTimeFormat('en-CA', { timeZone: z, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', weekday: 'short', hour: '2-digit', minute: '2-digit' })]));
export const dayTR = t => new Date((t + 10800) * 1000).toISOString().slice(0, 10); // Türkiye sabit UTC+3
/** Seans içinde mi? Verinin kendi zamanıyla sorulur. */
export function sessionOpen(m, t) {
  if (m === 'CRYPTO') return true;
  const p = local(t, m === 'BIST' ? 'Europe/Istanbul' : 'America/New_York');
  if (p.weekday === 'Sat' || p.weekday === 'Sun') return false;
  const x = +p.hour * 60 + +p.minute;
  return m === 'BIST' ? x >= 600 && x <= 1080 : x >= 570 && x <= 960;
}

export function newRun({ capital, profile, markets, fees = FEES, often = false, t }) {
  return { v: 1, id: t + '-' + Math.random().toString(36).slice(2, 7), often, start: t, lastT: t, capital, cash: capital, profile, markets: [...markets], fees: structuredClone(fees),
    pos: {}, trades: [], log: [], curve: [[t, capital]], peak: capital, maxDD: 0, day: dayTR(t), dayEq: capital, dayStop: false, halted: false, ended: false, cool: {}, feesPaid: 0, scans: 0 };
}
export function fxAt(data, t) {
  const p = data.fx; if (!p) return null;
  if (p.live && (!p.c.length || t - p.live.t < 3600)) return p.live.p;
  const i = idx(p.t, t); return i < 0 ? (p.c[0] || null) : p.c[i];
}
const costTL = (f, tl, fx) => tl * f.pct + f.fixUsd * (fx || 0);
export function equity(run, data, t, live) {
  let e = run.cash;
  for (const q of Object.values(run.pos)) e += q.qty * lastPrice(q, data, t, live) * rate(q.m, data, t, q.fx);
  return e;
}
const rate = (m, data, t, fb) => m === 'US' ? (fxAt(data, t) || fb) : 1;
function lastPrice(q, data, t, live) {
  const p = data.sym[q.s]; if (!p) return q.last ?? q.entry;
  if (live && p.live) return p.live.p;
  const i = idx(p.t, t - BAR); return i < 0 ? (q.last ?? q.entry) : p.c[i];
}
function log(run, t, k, msg, s) { run.log.push({ t, k, msg, ...(s && { s }) }); if (run.log.length > 400) run.log.splice(0, run.log.length - 400); }

function sell(run, data, q, px, t, why, kind) {
  const f = run.fees[q.m], fx = rate(q.m, data, t, q.fx), net = px * (1 - f.slip), gross = q.qty * net * fx, fee = costTL(f, gross, fx);
  run.cash += gross - fee; run.feesPaid += fee;
  const pnl = gross - fee - q.paid;
  run.trades.push({ s: q.s, m: q.m, qty: q.qty, in: q.entry, out: net, t0: q.t, t1: t, paid: q.paid, pnl, why0: q.why, why1: why, kind });
  delete run.pos[q.s];
  run.cool[q.s] = t + (pnl > 0 ? RULES.coolWin : RULES.coolLoss);
  log(run, t, 'sell', `${data.sym[q.s]?.meta.code ?? q.s} satıldı: ${why}`, { s: q.s, tl: gross, pnl });
}

/** Tek tarama. t: şimdiki zaman (sn). ctx: {live, news, fund}. Karar tablosunu döndürür. */
export function step(run, data, t, ctx = {}) {
  if (run.ended || t <= run.lastT) return [];
  const P = PROFILES[run.profile];
  const views = {};
  for (const [s, p] of Object.entries(data.sym)) if (run.markets.includes(p.meta.m) || run.pos[s]) { const w = view(p, t, ctx); if (w) views[s] = w; }
  run.scans++;

  // 1) Açık pozisyonlar: önce zarar-kes / iz süren stop, sonra sinyal bozulması
  for (const q of Object.values(run.pos)) {
    const p = data.sym[q.s], w = views[q.s]; if (!p || !w) continue;
    let out = null, at = t;
    for (let i = idx(p.t, q.seen - 1) + 1; i <= w.i; i++) {
      if (p.t[i] < q.seen) continue;
      if (p.l[i] <= q.stop) { out = Math.min(p.o[i], q.stop); at = Math.max(q.t, Math.min(t, p.t[i] + BAR)); break; }
      q.high = Math.max(q.high, p.h[i]); trail(q); q.seen = p.t[i] + BAR;
    }
    if (out == null && w.pt > q.pt && w.fresh) {
      if (w.price <= q.stop) out = w.price; else { q.high = Math.max(q.high, w.price); trail(q); }
    }
    q.last = w.price; q.pt = Math.max(q.pt, w.pt);
    if (out != null) { const win = q.stop > q.entry; sell(run, data, q, out, at, win ? 'kâr koruma seviyesine indi' : 'zarar-kes seviyesine indi', win ? 'trail' : 'stop'); continue; }
    if (!w.fresh || !sessionOpen(q.m, w.pt)) continue;
    if (w.trend != null && w.score < RULES.exitScore) sell(run, data, q, w.price, t, `sinyal zayıfladı (puan ${pt100(w.score)})`, 'signal');
    else if (t - q.t > RULES.maxHold && w.price < q.entry * 1.01) sell(run, data, q, w.price, t, 'uzun süredir ilerlemiyor', 'time');
  }

  // 2) Sigortalar
  let eq = equity(run, data, t, ctx.live);
  const d = dayTR(t);
  if (d !== run.day) { run.day = d; run.dayEq = eq; run.dayStop = false; }
  run.peak = Math.max(run.peak, eq);
  const dd = 1 - eq / run.peak; run.maxDD = Math.max(run.maxDD, dd);
  if (!run.halted && dd >= P.maxDD) { run.halted = true; log(run, t, 'halt', `Sigorta attı: zirveden kayıp %${(dd * 100).toFixed(1)}. Açık pozisyonlar kapatılıyor, yeni alım yok.`); }
  if (run.halted) for (const q of Object.values(run.pos)) { const w = views[q.s]; if (w?.fresh && sessionOpen(q.m, w.pt)) sell(run, data, q, w.price, t, 'toplam kayıp sigortası', 'halt'); }
  if (!run.dayStop && eq < run.dayEq * (1 - P.dayLoss)) { run.dayStop = true; log(run, t, 'halt', `Günlük kayıp sınırı (%${(P.dayLoss * 100).toFixed(1)}) aşıldı. Yarına kadar yeni alım yok.`); }

  // 3) Yeni alımlar
  const table = [];
  for (const [s, w] of Object.entries(views)) {
    const p = data.sym[s], m = p.meta.m; if (!run.markets.includes(m)) continue;
    const g = regime(data, m, t, ctx.live), need = P.entry - (run.often ? 0.24 : 0) + (g < 0 ? 0.10 : 0), row = { s, ...w, regime: g, need };
    row.why = run.pos[s] ? 'elde' : gate(run, data, p, w, row, t, P, eq);
    table.push(row);
  }
  table.sort((a, b) => b.score - a.score);
  let bought = 0;
  for (const row of table) {
    if (row.why !== 'al' || bought >= 2) continue;
    if (Object.keys(run.pos).length >= P.maxPos) { row.why = 'pozisyon sınırı dolu'; continue; }
    if (buy(run, data, row, t, P, eq)) { row.why = 'alındı'; bought++; } else row.why = 'nakit/tutar yetersiz';
  }
  run.lastT = t;
  eq = equity(run, data, t, ctx.live);
  const c = run.curve, L = c.length;
  if (L > 1 && t - c[L - 2][0] < BAR) c[L - 1] = [t, eq]; else c.push([t, eq]);
  return table;
}
const pt100 = x => (x > 0 ? '+' : '') + Math.round(x * 100);
function trail(q) { if (q.high - q.entry >= q.r) q.stop = Math.max(q.stop, q.high - q.atr * RULES.trailAtr, q.entry * 1.001); }
export function regime(data, m, t, live) { const p = data.index?.[m]; return p ? (dailyTrend(p, t, live) ?? 0) : 0; }
export const stopDist = w => Math.max(w.atr * RULES.stopAtr, w.price * 0.006);

function size(run, w, P, eq, reg) {
  const stop = stopDist(w) / w.price;
  return Math.min(eq * P.risk * (reg < 0 ? 0.5 : 1) / stop, eq * P.cap, run.cash * 0.98);
}
function gate(run, data, p, w, row, t, P, eq) {
  const m = p.meta.m;
  if (!w.fresh || !sessionOpen(m, w.pt) || (m !== 'CRYPTO' && !sessionOpen(m, w.pt + 1200))) return 'piyasa kapalı';
  if (run.halted) return 'sigorta attı'; if (run.dayStop) return 'günlük sınır';
  if ((run.cool[row.s] ?? 0) > t) return 'bekleme süresi';
  if (w.score < row.need) return 'puan yetersiz';
  if ((w.trend ?? 0) <= 0) return 'uzun vadeli trend zayıf';
  if (w.mom <= 0) return 'kısa vadeli ivme yok';
  if (w.flash < 0) return 'şu an düşüyor'; // geçmiş testte: düşerken almamak az da olsa iyi, ani düşüşte satmak kötü sonuç verdi
  if (w.rsi > 74) return 'aşırı alınmış';
  if (w.news != null && w.news < -0.4) return 'olumsuz haber';
  const tl = size(run, w, P, eq, row.regime), f = run.fees[m], fx = fxAt(data, t);
  if (tl < RULES.minTL) return 'nakit/tutar yetersiz';
  const cost = 2 * (f.slip + costTL(f, tl, fx) / tl);
  if (stopDist(w) / w.price < cost * RULES.costGate) return `masraf yüksek (%${(cost * 100).toFixed(1)})`;
  return 'al';
}
function buy(run, data, row, t, P, eq) {
  const p = data.sym[row.s], m = p.meta.m, f = run.fees[m], fx = rate(m, data, t, null); if (!fx) return false;
  const px = row.price * (1 + f.slip); let tl = size(run, row, P, eq, row.regime);
  let qty = tl / (px * fx); if (m === 'BIST') qty = Math.floor(qty); // BIST'te küsurat yok
  tl = qty * px * fx; const fee = costTL(f, tl, fx);
  if (!(qty > 0) || tl < Math.min(RULES.minTL, 200) || tl + fee > run.cash) return false;
  const r = stopDist(row);
  run.cash -= tl + fee; run.feesPaid += fee;
  const why = explain(row);
  run.pos[row.s] = { s: row.s, m, qty, entry: px, fx, paid: tl + fee, t, seen: Math.max(row.pt, row.i < 0 ? 0 : p.t[row.i] + BAR), pt: row.pt, stop: px - r, r, atr: row.atr, high: px, last: row.price, why };
  log(run, t, 'buy', `${p.meta.code} alındı: ${why}`, { s: row.s, tl });
  return true;
}
export function explain(w) {
  const a = [];
  if (w.trend > 0.3) a.push('günlük trend yukarı'); if (w.mom > 0.3) a.push('kısa vadede ivme güçlü');
  if (w.timing >= 0.8) a.push('alım hacmi arttı'); if (w.news > 0.2) a.push('haberler olumlu'); if (w.fund > 0.2) a.push('şirket verileri iyi');
  return (a.length ? a.join(', ') : 'puan eşiği aşıldı') + ` (puan ${pt100(w.score)})`;
}

/** (from, to] aralığını 15 dk adımlarla oynatır. */
export function replay(run, data, to, ctx = {}, onStep) {
  let t = Math.floor(run.lastT / BAR) * BAR + BAR, n = 0;
  for (; t <= to; t += BAR) { step(run, data, t, { ...ctx, live: false }); if (onStep?.(t, ++n) === false) break; }
  return n;
}
/** Eşit ağırlıklı al-tut karşılaştırması (yüzde getiri, masrafsız, TL). */
export function holdReturn(data, markets, a, b) {
  const r = [];
  for (const p of Object.values(data.sym)) {
    if (!markets.includes(p.meta.m)) continue;
    const i = Math.max(0, idx(p.t, a - BAR)), j = idx(p.t, b - BAR); if (j <= i) continue;
    const k = p.meta.m === 'US' ? (fxAt(data, b) || 1) / (fxAt(data, a) || 1) : 1; r.push(p.c[j] / p.c[i] * k - 1);
  }
  return r.length ? r.reduce((x, y) => x + y) / r.length : null;
}
export function stats(run) {
  const w = run.trades.filter(x => x.pnl > 0), l = run.trades.filter(x => x.pnl <= 0), sum = a => a.reduce((x, y) => x + y.pnl, 0);
  return { n: run.trades.length, win: run.trades.length ? w.length / run.trades.length : null, realized: sum(run.trades), pf: l.length && sum(l) ? sum(w) / -sum(l) : null };
}
