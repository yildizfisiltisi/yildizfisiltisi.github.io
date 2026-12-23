// Karar motoru (hesap birimi USDT). Canlıda, sayfa kapalıyken geçen süreyi tamamlarken ve geçmiş testte aynı kod çalışır.
import { DIP, BYSYM } from './universe.js';
export const M5 = 300, H1 = 3600;
export const STRATS = { mix: 'Karma', trend: 'Güç takibi', dip: 'Dip avcısı' };
// scale: tutar çarpanı. maxDD: zirveden bu kadar kayıpta her şey satılır.
export const PROFILES = {
  low: { name: 'Düşük risk', scale: 0.6, maxDD: 0.20 },
  mid: { name: 'Dengeli', scale: 1, maxDD: 0.30 },
  high: { name: 'Yüksek risk', scale: 1.6, maxDD: 0.45 },
};
export const TREND = { look: 336, vol: 168, ma: 1200, maStock: 480, k: 4, volT: 0.5, minZ: 0.3, hyst: 1.5, band: 0.05 };
export const DIPR = { bars: 12, vol: 288, z: 4, k: 4, tp: 0.02, sl: 0.04, hold: 12 * H1 };
export const FEE = 0.00075, SLIP = 0.00025, MIN = 5; // Binance: %0,1, BNB ile %0,075; en küçük emir 5 USDT

export function idx(t, x) { let lo = 0, hi = t.length - 1, r = -1; while (lo <= hi) { const m = (lo + hi) >> 1; if (t[m] <= x) { r = m; lo = m + 1; } else hi = m - 1; } return r; }
/** bars: [[t,o,h,l,c]...] yalnız kapanmış mumlar */
export function series(bars) {
  const f = i => Float64Array.from(bars, b => b[i]), n = bars.length, p = { t: f(0), h: f(2), l: f(3), c: f(4), n };
  p.r2 = new Float64Array(n + 1); p.cs = new Float64Array(n + 1); // önek toplamları
  for (let i = 0; i < n; i++) { const r = i ? p.c[i] / p.c[i - 1] - 1 : 0; p.r2[i + 1] = p.r2[i] + r * r; p.cs[i + 1] = p.cs[i] + p.c[i]; }
  return p;
}
const vol = (p, i, k) => Math.sqrt((p.r2[i + 1] - p.r2[i + 1 - k]) / k), ma = (p, i, k) => i + 1 >= k ? (p.cs[i + 1] - p.cs[i + 1 - k]) / k : null;
const at = (p, t, sec) => { const i = idx(p.t, t - sec); return i >= 0 && t - p.t[i] <= sec * 3 ? i : -1; };

/** Piyasa filtresi: BTC 50 günlük ortalamasının üstünde mi (altın hariç), hisse tokenlarında Nasdaq 20 günlük. */
export function gate(H, s, t) {
  if (s === 'PAXGUSDT') return true;
  const st = BYSYM[s]?.g === 'STOCK', p = H[st ? 'QQQBUSDT' : 'BTCUSDT']; if (!p) return false;
  const i = at(p, t, H1), m = i < 0 ? null : ma(p, i, st ? TREND.maStock : TREND.ma); return m != null && p.c[i] >= m;
}
/** 14 günlük güç: getiri / kendi oynaklığı */
export function strength(p, t) {
  const i = p ? at(p, t, H1) : -1; if (i < TREND.look) return null;
  const v = vol(p, i, TREND.vol); return v > 0 ? { z: Math.log(p.c[i] / p.c[i - TREND.look]) / (v * Math.sqrt(TREND.look)), v } : null;
}
/** Son 1 saatlik hareket, son 24 saatin 5 dk oynaklığına göre. live: anlık fiyat */
export function shock(p, t, live) {
  const i = p ? at(p, t, M5) : -1; if (i < DIPR.vol + DIPR.bars) return null;
  const v = vol(p, i, DIPR.vol); return v > 0 ? Math.log((live ?? p.c[i]) / p.c[i - DIPR.bars]) / (v * Math.sqrt(DIPR.bars)) : null;
}

export function newRun({ capital, strat, profile, syms, fee = FEE, t, tl, fx }) {
  const w = strat === 'mix' ? { trend: 0.5, dip: 0.5 } : { [strat]: 1 };
  return { v: 2, id: t + '-' + Math.random().toString(36).slice(2, 7), start: t, lastT: t, m5: Math.floor(t / M5) * M5, h1: 0, capital, tl, fx, strat, profile, syms: [...syms], fee,
    sl: Object.fromEntries(Object.entries(w).map(([k, x]) => [k, { cash: capital * x, pos: {} }])), trades: [], log: [], curve: [[t, capital]], peak: capital, maxDD: 0, halted: false, feesPaid: 0, orders: 0, turnover: 0 };
}
export const positions = run => Object.entries(run.sl).flatMap(([k, s]) => Object.values(s.pos).map(q => ({ ...q, sl: k })));
const seq = (s, px) => { let e = s.cash; for (const q of Object.values(s.pos)) e += q.qty * (px(q.s, 0) ?? q.last ?? q.avg); return e; };
/** px(s, yön): yön 1 = alış emri (satıcı fiyatı), -1 = satış emri (alıcı fiyatı), 0 = değerleme */
export const equity = (run, px) => Object.values(run.sl).reduce((a, s) => a + seq(s, px), 0);
function log(run, t, k, msg, x) { run.log.push({ t, k, msg, ...x }); if (run.log.length > 500) run.log.splice(0, 100); }

function buy(run, k, s, usd, px, t, why) {
  const S = run.sl[k], p = px(s, 1); usd = Math.min(usd, S.cash); if (!(p > 0) || usd < MIN) return false;
  const fee = usd * run.fee, qty = (usd - fee) / p, q = S.pos[s] ??= { s, qty: 0, avg: 0, cost: 0, t };
  q.cost += usd; q.qty += qty; q.avg = q.cost / q.qty; q.last = p; q.buy = p; S.cash -= usd; run.feesPaid += fee; run.orders++; run.turnover += usd;
  log(run, t, 'buy', `${code(s)} alındı: ${why}`, { usd }); return true;
}
function sell(run, k, s, part, px, t, why, fix) {
  const S = run.sl[k], q = S.pos[s], p = fix ?? px(s, -1); if (!(p > 0)) return false;
  if (q.qty * p * (1 - part) < MIN) part = 1; // kalan kırıntı satılamaz
  const gross = q.qty * part * p; if (gross < MIN && part < 1) return false;
  const fee = gross * run.fee, cost = q.cost * part, pnl = gross - fee - cost;
  S.cash += gross - fee; run.feesPaid += fee; run.orders++; run.turnover += gross;
  run.trades.push({ s, k, in: q.avg, out: p, t0: q.t, t1: t, cost, pnl, why }); if (run.trades.length > 1500) run.trades.splice(0, 300);
  log(run, t, 'sell', `${code(s)} ${part < 1 ? 'azaltıldı' : 'satıldı'}: ${why}`, { usd: gross, pnl });
  if (part === 1) delete S.pos[s]; else { q.qty *= 1 - part; q.cost -= cost; } return true;
}
const code = s => BYSYM[s]?.code ?? s;

/** Güç takibi: her saat kapanışında en güçlü 4 varlığa yeniden dağıt */
export function rank(run, H, t) {
  const S = run.sl.trend, r = [];
  for (const s of run.syms) { const x = strength(H[s], t); r.push({ s, z: x?.z ?? null, v: x?.v, gate: gate(H, s, t), w: 0 }); }
  const held = s => S?.pos[s] ? TREND.hyst : 1;
  r.sort((a, b) => (b.z ?? -99) * held(b.s) - (a.z ?? -99) * held(a.s));
  const sc = PROFILES[run.profile].scale;
  r.slice(0, TREND.k).forEach(x => { if (x.z > TREND.minZ && x.gate) x.w = Math.min(1 / TREND.k, sc * TREND.volT / (x.v * Math.sqrt(8760)) / TREND.k); });
  return r;
}
function rebalance(run, H, t, px, now = t) {
  const S = run.sl.trend, r = rank(run, H, t); if (!r.some(x => x.z != null)) return; const eq = seq(S, px), W = Object.fromEntries(r.map(x => [x.s, x]));
  for (const q of Object.values(S.pos)) {
    const w = q.qty * (px(q.s, 0) ?? q.avg) / eq, x = W[q.s]; if (!x || x.z == null) continue;
    if (!x.w) sell(run, 'trend', q.s, 1, px, now, !x.gate ? 'piyasa filtresi kapandı' : 'en güçlü 4 arasından çıktı');
    else if (w - x.w >= TREND.band) sell(run, 'trend', q.s, 1 - x.w / w, px, now, 'payı hedefin üstüne çıktı');
  }
  for (const x of r) if (x.w) { const q = S.pos[x.s], w = q ? q.qty * (px(x.s, 0) ?? q.avg) / eq : 0; if (!q || x.w - w >= TREND.band) buy(run, 'trend', x.s, (x.w - w) * eq, px, now, `14 günlük gücü yüksek (${x.z.toFixed(1)})`); }
}
/** Dip avcısı: çok sert saatlik düşüşü al; %2 kâr, %4 zarar ya da 12 saatte çık */
function dipExit(run, t, px, bar) {
  const S = run.sl.dip; if (!S) return;
  for (const q of Object.values(S.pos)) {
    const up = q.buy * (1 + DIPR.tp), dn = q.buy * (1 - DIPR.sl), b = bar?.(q.s), p = b ? b.c : px(q.s, -1); if (!(p > 0)) continue;
    if ((b ? b.l : p) <= dn) sell(run, 'dip', q.s, 1, px, t, 'zarar-kes (%4)', b ? Math.min(dn, b.o) * (1 - SLIP) : p); // aynı mumda ikisi de varsa kötüsü sayılır
    else if ((b ? b.h : p) >= up) sell(run, 'dip', q.s, 1, px, t, 'kâr alındı (%2)', b ? up * (1 - SLIP) : p);
    else if (t - q.t >= DIPR.hold) sell(run, 'dip', q.s, 1, px, t, '12 saat doldu');
  }
}
function dipEnter(run, M, t, px, now = t) {
  const S = run.sl.dip, c = DIP.map(s => [s, shock(M[s], t)]).filter(x => x[1] != null && x[1] < -DIPR.z && !S.pos[x[0]]).sort((a, b) => a[1] - b[1]);
  for (const [s, z] of c) { if (Object.keys(S.pos).length >= DIPR.k) break; buy(run, 'dip', s, seq(S, px) / DIPR.k * Math.min(1, PROFILES[run.profile].scale), px, now, `1 saatte sert düşüş (${z.toFixed(1)})`); }
}
function guard(run, t, px) {
  const e = equity(run, px); run.peak = Math.max(run.peak, e); const dd = 1 - e / run.peak; run.maxDD = Math.max(run.maxDD, dd);
  if (!run.halted && dd >= PROFILES[run.profile].maxDD) { run.halted = true; log(run, t, 'halt', `Sigorta attı: zirveden kayıp %${(dd * 100).toFixed(1)}. Her şey satılıyor.`); for (const [k, S] of Object.entries(run.sl)) for (const s of Object.keys(S.pos)) sell(run, k, s, 1, px, t, 'kayıp sigortası'); }
  return e;
}
function mark(run, t, e, gap) { const c = run.curve, n = c.length; if (n > 1 && t - c[n - 2][0] < gap) c[n - 1] = [t, e]; else c.push([t, e]); }

/** Canlı: her saniye çağrılır. data: {H, M}. Sinyaller yalnız kapanmış mumla, emirler o anki alıcı/satıcı fiyatıyla. */
export function live(run, data, now, px) {
  for (const S of Object.values(run.sl)) for (const q of Object.values(S.pos)) q.last = px(q.s, 0) ?? q.last;
  if (!run.halted) {
    dipExit(run, now, px);
    const b = Math.floor(now / M5) * M5, h = Math.floor(now / H1) * H1, has = (p, t, s) => p && p.n && p.t[p.n - 1] + s >= t;
    if (run.sl.dip && b > run.m5 && DIP.every(s => has(data.M[s], b, M5))) { dipEnter(run, data.M, b, px, now); run.m5 = b; }
    if (run.sl.trend && h > run.h1 && has(data.H.BTCUSDT, h, H1)) { rebalance(run, data.H, h, px, now); run.h1 = h; }
  }
  const e = guard(run, now, px); run.lastT = now; mark(run, now, e, M5); return e;
}
/** Geçmişi 5 dk (dip) / 1 saat adımlarla oynat */
export function replay(run, data, to) {
  const dip = !!run.sl.dip, st = dip ? M5 : H1; let t = Math.floor(run.lastT / st) * st + st;
  const cur = {}, look = (P, s, x, sec) => { const p = P[s]; if (!p?.n) return -1; let i = cur[sec + s] ?? idx(p.t, x - sec); while (i + 1 < p.n && p.t[i + 1] <= x - sec) i++; cur[sec + s] = i; return i; };
  const close = s => { let i = dip && data.M[s] ? look(data.M, s, t, M5) : -1; if (i >= 0) return data.M[s].c[i]; i = look(data.H, s, t, H1); return i >= 0 ? data.H[s].c[i] : null; };
  const px = (s, d) => { const c = close(s); return c == null ? null : c * (1 + d * SLIP); };
  const bar = s => { const i = look(data.M, s, t, M5), p = data.M[s]; return i < 1 ? null : { o: p.c[i - 1], h: p.h[i], l: p.l[i], c: p.c[i] }; };
  for (; t <= to; t += st) {
    if (!run.halted) { if (dip) { dipExit(run, t, px, bar); dipEnter(run, data.M, t, px); run.m5 = t; } if (t % H1 === 0 && run.sl.trend) { rebalance(run, data.H, t, px); run.h1 = t; } }
    if (t % H1 === 0) { mark(run, t, guard(run, t, px), H1); }
    run.lastT = t;
  }
  return run;
}
export function stats(run) { const w = run.trades.filter(x => x.pnl > 0).length, n = run.trades.length; return { n, win: n ? w / n : null, realized: run.trades.reduce((a, x) => a + x.pnl, 0) }; }
