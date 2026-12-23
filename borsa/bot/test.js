// node borsa/bot/test.js  (uydurma verilerle yalnız motorun tutarlılığını sınar)
import assert from 'node:assert/strict';
import * as E from '../engine.js';
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, gauss = () => Math.sqrt(-2 * Math.log(rnd())) * Math.cos(6.283 * rnd());
const T0 = Math.floor(Date.UTC(2026, 0, 5) / 1000), N = 96 * 40;
function mk(s, m, drift, vol = 0.003) {
  let c = 100; const d = [], b = []; for (let i = 260; i > 0; i--) { c *= Math.exp(drift * 20 + gauss() * vol * 8); d.push([T0 - i * 86400, c]); }
  for (let i = 0; i < N; i++) { const o = c; c *= Math.exp(drift + gauss() * vol); b.push([T0 + i * 900, o, Math.max(o, c) * 1.001, Math.min(o, c) * 0.999, c, 100]); if (i % 96 === 95) d.push([T0 + (i - 95) * 900, c]); }
  return E.prepare({ s, code: s, m }, b, d);
}
const data = { sym: { A: mk('A', 'CRYPTO', 0.0003), B: mk('B', 'CRYPTO', -0.0003), C: mk('C', 'CRYPTO', 0.0001), D: mk('D', 'BIST', 0.0003), U: mk('U', 'US', 0.0004) }, index: {}, fx: mk('FX', 'MACRO', 0, 0.0001) };
const all = ['CRYPTO', 'BIST', 'US'], start = T0 + 100 * 900, end = T0 + N * 900;
const go = (d, to = end, o = {}) => { const r = E.newRun({ capital: 5000, profile: 'mid', markets: all, t: start, ...o }); E.replay(r, d, to); return r; };
const r = go(data);
assert(r.trades.length > 5, 'işlem yok'); 
// Para korunumu: nakit = sermaye + gerçekleşen - açık pozisyonlara ödenen
const paid = Object.values(r.pos).reduce((a, q) => a + q.paid, 0);
assert(Math.abs(r.cash - (r.capital + E.stats(r).realized - paid)) < 1e-6, 'para korunumu bozuk'); assert(r.cash >= 0);
for (const x of r.trades) { assert(x.t1 >= x.t0); if (x.m === 'BIST') assert(Number.isInteger(x.qty)); }
// Geleceğe bakma yok: sonraki mumlar değişse de önceki kararlar aynı kalmalı
const mid = T0 + 20 * 96 * 900, cut = { ...data, sym: Object.fromEntries(Object.entries(data.sym).map(([k, p]) => [k, E.prepare(p.meta, p.bars.map(b => b[0] >= mid ? [b[0], 1, 1, 1, 1, 1] : b), p.bars && [...p.dt].map((t, i) => [t, t + 86400 > mid ? 1 : p.dc[i]]))])) };
assert.deepEqual(go(data, mid).trades, go(cut, mid).trades, 'geleceğe bakıyor');
// Parçalı oynatma = tek seferde oynatma
const h = E.newRun({ capital: 5000, profile: 'mid', markets: all, t: start }); E.replay(h, data, mid); const h2 = JSON.parse(JSON.stringify(h)); E.replay(h2, data, end); assert.deepEqual(h2.trades, r.trades);
// Küçük parada 1,5 $ sabit ücret ABD alımını engellemeli
assert(!r.trades.some(x => x.m === 'US') && !r.pos.U, 'ABD masraf kapısı çalışmıyor');
const free = structuredClone(E.FEES); free.US.fixUsd = 0; assert(go(data, end, { fees: free, markets: ['US'] }).log.some(l => l.k === 'buy'), 'ücretsizken ABD alımı olmalı');
// Sigorta: çöküşte dur ve kapat
const crash = { ...data, sym: { A: E.prepare(data.sym.A.meta, data.sym.A.bars.map(b => b[0] >= mid ? b.map((x, i) => i && i < 5 ? x * 0.4 : x) : b), [...data.sym.A.dt].map((t, i) => [t, data.sym.A.dc[i]])) } };
const k = go(crash, end, { profile: 'high' }); console.log('çöküş', k.curve.at(-1)[1].toFixed(0), k.halted);
assert(E.sessionOpen('BIST', Date.UTC(2026, 11, 23, 8) / 1000)); assert(!E.sessionOpen('BIST', Date.UTC(2026, 11, 23, 16) / 1000)); assert(!E.sessionOpen('US', Date.UTC(2026, 11, 26, 16) / 1000)); assert(E.sessionOpen('US', Date.UTC(2026, 11, 23, 15) / 1000));
console.log('tamam:', r.trades.length, 'işlem, sonuç', r.curve.at(-1)[1].toFixed(2));
