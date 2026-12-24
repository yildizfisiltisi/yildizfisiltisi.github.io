// node borsa/bot/test.js : yapay veriyle tutarlılık sınaması (ağ gerekmez)
import assert from 'node:assert/strict';
import { COINS, RISK, MIN, Tape, Brain, newRun, decide, equity, resume } from '../engine.js';
let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, N = COINS.length;
const model = { first: COINS.map((_, i) => Array.from({ length: (i < 2 ? 2 : 3) * 12 + 1 }, () => (rnd() - 0.5) * 0.2)), second: COINS.map(() => [0.3, ...Array(11).fill(0)]) };
const sim = (opt, n = 900, f = null) => {
  s = 11; const b = new Brain(model), px = COINS.map((_, i) => 100 * (i + 1)); let run = null, bk, looks = [];
  for (let t = 1; t < 1900 + n; t++) {
    px.forEach((p, i) => { px[i] = p * (1 + (rnd() - 0.5) * 4e-4 + (f?.(t) ?? 0)); const v = 1000 * rnd(); b.tape[i].push(t, px[i], v, v * rnd()); });
    bk = px.map(p => [p * 0.99999, p * 1.00001, 1 + rnd(), 1 + rnd()]); if (!b.ok) continue;
    const l = b.look(t, bk); looks.push(l[0].bp); if (t < 1900) continue; run ??= newRun({ tl: 5000, fx: 50, ask: 50, risk: 'mid', pace: 10, fee: 0, ...opt, t: t - 1 });
    const o = run.orders; decide(run, l, bk, t); assert.ok(run.cash >= -1e-9, 'nakit eksi'); assert.ok(run.halted || run.orders > o || t - run.lastOrder < run.pace, 'tempo tutmadı');
  }
  return { run, bk, looks };
};
for (const pace of [5, 10, 18]) for (const fee of [0, 0.00075]) {
  const { run, bk } = sim({ pace, fee }); assert.ok(run.orders / (run.active / 60) >= 3, 'dakikada 3 işlemden az');
  resume(run, bk, run.lastT + 100); assert.equal(Object.keys(run.pos).length, 0);
  assert.ok(Math.abs(run.tape.length <= 300 && equity(run, bk) - run.cash) < 1e-9); assert.ok(run.wins <= run.closed);
}
{ // para korunumu: nakit değişimi = satış karları toplamı
  const { run, bk } = sim({}, 120); resume(run, bk, 1e6); const p = run.tape.reduce((a, e) => a + (e.pnl ?? 0), 0); assert.ok(run.tape.length < 200); assert.ok(Math.abs(run.cash - run.cap - p) < 1e-8, 'para korunmadı');
}
{ // geleceğe bakmama: ortak geçmiş aynı öngörüyü verir
  const a = sim({}, 100).looks, b = sim({}, 300).looks; assert.deepEqual(a, b.slice(0, a.length));
}
{ // kayıp sigortası
  const { run } = sim({ risk: 'high', fee: 0.001 }, 9000); assert.ok(run.halted, 'sigorta atmadı'); assert.ok(run.dd < RISK.high.dd + 0.01); assert.equal(Object.keys(run.pos).length, 0);
}
{ const T = new Tape(); T.push(1, 10, 1, 1); T.push(4, 11, 1, 1); assert.deepEqual(T.t, [1, 2, 3, 4]); T.push(3, 9, 1, 1); assert.equal(T.t.length, 4); }
assert.ok(MIN >= 5 && N === 6); console.log('tamam');
