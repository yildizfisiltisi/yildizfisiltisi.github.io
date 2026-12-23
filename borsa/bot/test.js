// node borsa/bot/test.js : uydurma verilerle motorun tutarlılığını sınar (kazancı değil)
import assert from 'node:assert/strict';
import * as E from '../engine.js';
import { DIP } from '../universe.js';
let seed = 11; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, ga = () => Math.sqrt(-2 * Math.log(rnd())) * Math.cos(6.283 * rnd());
const N = 12 * 24 * 100, T0 = Math.floor(Date.UTC(2026, 0, 1) / 1000), raw = { H: {}, M: {} };
DIP.forEach((s, k) => { let c = 100; const m = [], h = []; for (let i = 0; i < N; i++) { const o = c; c *= Math.exp(ga() * 0.002 + (k + 3) * 1e-5 + (rnd() < 0.0004 ? -0.05 : 0)); m.push([T0 + i * 300, o, Math.max(o, c) * 1.0005, Math.min(o, c) * 0.9995, c]); if (i % 12 === 11) { const w = m.slice(-12); h.push([w[0][0], w[0][1], Math.max(...w.map(b => b[2])), Math.min(...w.map(b => b[3])), c]); } } raw.M[s] = m; raw.H[s] = h; });
const mk = (cut = Infinity) => Object.fromEntries(['H', 'M'].map(K => [K, Object.fromEntries(DIP.map(s => [s, E.series(raw[K][s].map(b => b[0] + (K === 'H' ? 3600 : 300) > cut ? [b[0], 1, 1, 1, 1] : b))]))]));
const D = mk(), a = T0 + 1300 * 3600, mid = T0 + 1800 * 3600, end = T0 + N * 300, go = (d, to, o) => E.replay(E.newRun({ capital: 1000, strat: 'mix', profile: 'mid', syms: DIP, t: a, ...o }), d, to);
const r = go(D, end); assert(r.trades.length > 20); assert(r.trades.some(x => x.k === 'dip') && r.trades.some(x => x.k === 'trend'));
const cost = E.positions(r).reduce((x, q) => x + q.cost, 0), cash = Object.values(r.sl).reduce((x, s) => x + s.cash, 0);
assert(Math.abs(cash + cost - 1000 - E.stats(r).realized) < 1e-6, 'para korunumu'); assert(Object.values(r.sl).every(s => s.cash >= -1e-9));
assert.deepEqual(go(D, mid).trades, go(mk(mid), mid).trades, 'geleceğe bakıyor');
const p = JSON.parse(JSON.stringify(go(D, mid))); assert.deepEqual(E.replay(p, D, end).trades, r.trades, 'parçalı oynatma farklı');
for (const x of r.trades.filter(x => x.k === 'dip' && x.why.startsWith('zarar'))) assert(x.pnl < 0);
// Sigorta: fiyatlar %60 düşünce her şey satılmalı, sonra alım olmamalı
const l = go(D, mid, { strat: 'trend', profile: 'high' }); if (E.positions(l).length) { const w = E.positions(l)[0], k = l.sl.trend; k.cash = 0; E.live(l, D, mid + 1, (s, d) => D.H[s].c[1799] * 0.4); assert(l.halted); assert.equal(E.positions(l).length, 0); const o = l.orders; E.live(l, D, mid + 3600, () => 50); assert.equal(l.orders, o); assert(w); }
// En küçük emir: 5 USDT altı açılmaz
assert.equal(go(D, end, { capital: 15 }).orders, 0);
console.log('tamam:', r.trades.length, 'satış,', r.orders, 'emir');
