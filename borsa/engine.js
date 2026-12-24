// Saniyelik al-sat motoru. Ağ erişimi yok; aynı kod canlıda ve kayıt üzerinde sınamada çalışır.
export const COINS = [['BTC', 'Bitcoin'], ['ETH', 'Ethereum'], ['SOL', 'Solana'], ['XRP', 'XRP'], ['DOGE', 'Dogecoin'], ['BNB', 'BNB']].map(([c, name]) => ({ c, name, s: c + 'USDT' }));
export const RISK = { low: { name: 'Düşük', share: 0.10, dd: 0.05 }, mid: { name: 'Orta', share: 0.20, dd: 0.10 }, high: { name: 'Yüksek', share: 0.33, dd: 0.20 } };
export const HOR = 10, KEEP = 2100, MIN = 5;           // öngörü ufku (sn), saklanan saniye, en küçük emir (USDT)
export const HOLD = 120, STOP = 0.004;                 // en uzun tutma (sn), işlem başına zarar-kes
const WIN = [1, 3, 10, 30, 120, 600], NF = 12;
const clip = (x, a) => x > a ? a : x < -a ? -a : x;

/** Bir varlığın saniyelik geçmişi: c son fiyat (log), v hacim, b alıcı hacmi. */
export class Tape {
  constructor() { this.t = []; this.c = []; this.v = []; this.f = []; }
  push(t, c, v, b) {
    const n = this.t.length; if (n && t <= this.t[n - 1]) return;
    if (n) for (let x = this.t[n - 1] + 1; x < t; x++) this.add(x, this.c.at(-1), 0, 0); // işlemsiz saniye
    this.add(t, Math.log(c), v, 2 * b - v);
  }
  add(t, c, v, f) { this.t.push(t); this.c.push(c); this.v.push(v); this.f.push(f); if (this.t.length > KEEP + 300) for (const k of ['t', 'c', 'v', 'f']) this[k].splice(0, 300); }
  get ok() { return this.t.length > 1810; }
  stats() { // oynaklık ve pencere özetleri
    const n = this.t.length, r = []; let s = 0; for (let i = n - 1800; i < n; i++) { const d = this.c[i] - this.c[i - 1]; s += d * d; }
    const vol = Math.sqrt(Math.max(s / 1800, 1e-14)); let v = 0, f = 0, k = 0;
    for (const w of WIN) { for (; k < w; k++) { v += this.v[n - 1 - k]; f += this.f[n - 1 - k]; } r.push(clip((this.c[n - 1] - this.c[n - 1 - w]) / (vol * Math.sqrt(w)), 6), f / Math.max(v, 1)); }
    return { vol, r };
  }
}

/** İkinci kat: gerçek alıcı/satıcı fiyatından canlı öğrenen küçük model (unutmalı en küçük kareler). */
export class Learner {
  constructor(w, p = 0.03) { this.w = [...w]; this.P = Array.from({ length: NF }, (_, i) => Array.from({ length: NF }, (_, j) => i === j ? p : 0)); this.n = 0; }
  pred(x) { let s = 0; for (let i = 0; i < NF; i++) s += this.w[i] * x[i]; return s; }
  learn(x, y, lam = 0.99995) {
    const P = this.P, Px = P.map(r => r.reduce((a, q, j) => a + q * x[j], 0)); let d = lam; for (let i = 0; i < NF; i++) d += x[i] * Px[i];
    const e = y - this.pred(x); for (let i = 0; i < NF; i++) { const g = Px[i] / d; this.w[i] += g * e; for (let j = 0; j < NF; j++) P[i][j] = (P[i][j] - g * Px[j]) / lam; } this.n++;
  }
}

export class Brain {
  constructor(model) { this.model = model; this.tape = COINS.map(() => new Tape()); this.lrn = COINS.map((c, i) => new Learner(model.second[i])); this.mid = COINS.map(() => []); this.imb = COINS.map(() => []); this.wait = []; this.card = { n: 0, hit: 0, sxy: 0, sxx: 0, syy: 0 }; }
  get ok() { return this.tape.every(t => t.ok); }
  /** book: her varlık için [alıcı, satıcı, alıcı miktarı, satıcı miktarı]. Baz puan (on binde bir) cinsinden 10 sn öngörüsü döner. */
  look(t, book) {
    const st = this.tape.map(x => x.stats()), M = book.map(b => Math.log((b[0] + b[1]) / 2)), I = book.map(b => (b[2] - b[3]) / (b[2] + b[3] || 1));
    M.forEach((m, i) => { this.mid[i].push(m); this.imb[i].push(I[i]); if (this.mid[i].length > 40) { this.mid[i].shift(); this.imb[i].shift(); } });
    const L = this.mid[0].length, mv = (i, k) => L > k ? clip((M[i] - this.mid[i][L - 1 - k]) / (st[i].vol * Math.sqrt(k)), 6) : 0, gap = i => clip((M[i] - this.tape[i].c.at(-1)) / st[i].vol, 6);
    const out = COINS.map((_, i) => {
      let p = 0, k = 0; const W = this.model.first[i]; for (const a of i < 2 ? [0, 1] : [0, 1, i]) for (const x of st[a].r) p += W[k++] * x; p += W[k];
      const im = this.imb[i].slice(-5), x = [p, gap(i), I[i], im.reduce((a, b) => a + b, 0) / im.length, mv(i, 1), mv(i, 5), mv(i, 30), mv(0, 1), mv(0, 5), I[0], gap(0), 0]; // sabit terim yok: yükselen piyasayı beceri sanmasın
      return { x, vol: st[i].vol * 1e4, bp: this.lrn[i].pred(x) * st[i].vol * 1e4 };
    });
    // 10 saniye önceki öngörüleri gerçekleşenle karşılaştır ve öğren
    this.wait.push({ t, M, out });
    while (this.wait.length && t - this.wait[0].t >= HOR) {
      const o = this.wait.shift(); if (t - o.t > HOR + 1) continue;
      o.out.forEach((q, i) => { const y = (M[i] - o.M[i]) * 1e4; this.lrn[i].learn(q.x, clip(y / q.vol, 15)); if (i < 2) { const k = this.card; k.sxy += q.bp * y; k.sxx += q.bp * q.bp; k.syy += y * y; if (y && Math.abs(q.bp) > 0.1) { k.n++; k.hit += (q.bp > 0) === (y > 0); } } });
    }
    return out;
  }
}

export function newRun({ tl, fx, ask, risk, pace, fee, t }) {
  const cap = tl / ask;
  return { v: 3, id: t + '-' + Math.random().toString(36).slice(2, 7), start: t, lastT: t, active: 0, tl, fx, cap, cash: cap, pos: {}, risk, pace, fee, lastOrder: t, orders: 0, closed: 0, wins: 0, turnover: 0, feePaid: 0, spreadPaid: 0, best: 0, worst: 0, peak: cap, dd: 0, halted: false, tape: [], curve: [[t, cap]], mins: [] };
}
export function equity(run, book) { let e = run.cash; COINS.forEach((c, i) => { const q = run.pos[c.c]; if (q) e += q.qty * (book[i]?.[0] ?? q.last); }); return e; }

function order(run, i, side, book, t, why, forced) {
  const c = COINS[i].c, b = book[i], m = (b[0] + b[1]) / 2, e = { t, c, side, why, forced }; let usd;
  if (side > 0) {
    usd = Math.min(equity(run, book) * RISK[run.risk].share, run.cash); if (usd < MIN) return false;
    const fee = usd * run.fee, qty = (usd - fee) / b[1]; run.cash -= usd; run.pos[c] = { qty, cost: usd, px: b[1], t, last: b[0] }; run.feePaid += fee; run.spreadPaid += qty * (b[1] - m); e.px = b[1];
  } else {
    const q = run.pos[c]; usd = q.qty * b[0]; const fee = usd * run.fee; run.cash += usd - fee; run.feePaid += fee; run.spreadPaid += q.qty * (m - b[0]);
    e.px = b[0]; e.pnl = usd - fee - q.cost; e.sec = t - q.t; run.closed++; run.wins += e.pnl > 0; run.best = Math.max(run.best, e.pnl); run.worst = Math.min(run.worst, e.pnl); delete run.pos[c];
  }
  e.usd = usd; run.orders++; run.turnover += usd; run.lastOrder = t; run.mins.push(t); run.tape.push(e); if (run.tape.length > 300) run.tape.splice(0, 100); return true;
}
/** Bir saniyelik karar. look: Brain.look çıktısı. */
export function decide(run, look, book, t) {
  const n0 = run.orders, half = book.map(b => (b[1] - b[0]) / (b[1] + b[0]) * 1e4), fee = run.fee * 1e4;
  if (!run.halted) {
    // 1) Satışlar: öngörü eksiye döndü, süre doldu ya da zarar-kes
    COINS.forEach((c, i) => { const q = run.pos[c.c]; if (!q) return; q.last = book[i][0]; const g = book[i][0] / q.px - 1;
      if (g < -STOP) order(run, i, -1, book, t, 'zarar-kes'); else if (look[i].bp < 0) order(run, i, -1, book, t, 'düşüş bekleniyor'); else if (t - q.t > HOLD) order(run, i, -1, book, t, 'süre doldu'); });
    // 2) Alışlar: beklenen artış, alış-satış farkı ve komisyondan büyükse
    COINS.map((c, i) => [i, look[i].bp - 2 * half[i] - 2 * fee]).filter(([i, v]) => v > 0.05 && !run.pos[COINS[i].c]).sort((a, b) => b[1] - a[1]).forEach(([i]) => order(run, i, 1, book, t, 'artış bekleniyor'));
    // 3) Tempo: seçilen sürede emir çıkmadıysa eldeki en mantıklı hamle yapılır
    if (run.orders === n0 && t - run.lastOrder >= run.pace) {
      const o = COINS.map((c, i) => run.pos[c.c] ? [i, -1, -look[i].bp - half[i]] : [i, 1, look[i].bp - 2 * half[i]]).sort((a, b) => b[2] - a[2]);
      for (const [i, s] of o) if (order(run, i, s, book, t, 'tempo', true)) break;
    }
  }
  const e = equity(run, book); run.peak = Math.max(run.peak, e); run.dd = Math.max(run.dd, 1 - e / run.peak);
  if (!run.halted && 1 - e / run.peak >= RISK[run.risk].dd) { run.halted = true; COINS.forEach((c, i) => run.pos[c.c] && order(run, i, -1, book, t, 'kayıp sigortası')); }
  run.active++; run.lastT = t; while (run.mins.length && run.mins[0] <= t - 60) run.mins.shift();
  const c = run.curve; if (c.length > 1 && t - c.at(-2)[0] < 10) c[c.length - 1] = [t, e]; else c.push([t, e]); if (c.length > 4000) run.curve = c.filter((_, i) => i % 2 === 0 || i > c.length - 200);
  return e;
}
/** Uzun aradan sonra: kapalıyken işlem yapılamadığı için eldekiler şimdiki fiyattan kapatılır. */
export function resume(run, book, t) { COINS.forEach((c, i) => run.pos[c.c] && order(run, i, -1, book, t, 'ara verildi')); run.lastT = run.lastOrder = t; run.mins = []; }
